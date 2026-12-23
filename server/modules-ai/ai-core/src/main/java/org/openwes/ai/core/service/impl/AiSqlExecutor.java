package org.openwes.ai.core.service.impl;

import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.openwes.ai.api.dto.AnalysisResult;
import org.openwes.ai.api.utils.DatabaseSchemaUtils;
import org.openwes.ai.core.config.AiSqlProperties;
import org.openwes.ai.core.validation.SqlSafetyValidator;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.ResultSetMetaData;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Executes validated, read-only SQL on behalf of the AI analysis feature.
 *
 * <p>Every statement is checked by {@link SqlSafetyValidator} immediately before it reaches
 * JDBC. When a dedicated read-only account is configured, it is used through its own small
 * Hikari pool; the template applies a query timeout and a maximum row count.
 */
@Slf4j
@Component
public class AiSqlExecutor {

    private final JdbcTemplate jdbcTemplate;
    private final HikariDataSource ownedDataSource;

    @Autowired
    public AiSqlExecutor(DataSource dataSource, AiSqlProperties properties) {
        DataSource target = dataSource;
        if (StringUtils.isNotBlank(properties.getReadonlyDbUrl())) {
            HikariDataSource readOnly = new HikariDataSource();
            readOnly.setJdbcUrl(properties.getReadonlyDbUrl());
            readOnly.setUsername(properties.getReadonlyDbUsername());
            readOnly.setPassword(properties.getReadonlyDbPassword());
            readOnly.setReadOnly(true);
            readOnly.setMaximumPoolSize(properties.getReadonlyPoolSize());
            readOnly.setPoolName("ai-sql-readonly");
            this.ownedDataSource = readOnly;
            target = readOnly;
            log.info("AI SQL analysis uses the configured read-only datasource {}", properties.getReadonlyDbUrl());
        } else {
            this.ownedDataSource = null;
            log.warn("AI SQL analysis has no dedicated read-only datasource configured; "
                    + "configure ai.sql-analysis.readonly-db-url with a SELECT-only account");
        }
        this.jdbcTemplate = configure(new JdbcTemplate(target), properties);
    }

    AiSqlExecutor(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
        this.ownedDataSource = null;
    }

    static JdbcTemplate configure(JdbcTemplate template, AiSqlProperties properties) {
        template.setQueryTimeout(properties.getQueryTimeoutSeconds());
        template.setMaxRows(properties.getMaxRows());
        return template;
    }

    public List<Map<String, Object>> queryForList(String sql) {
        SqlSafetyValidator.validate(sql);
        return jdbcTemplate.queryForList(sql);
    }

    public List<AnalysisResult.ColumnMetadata> getColumnMetadata(String sql) {
        SqlSafetyValidator.validate(sql);
        List<AnalysisResult.ColumnMetadata> columns = jdbcTemplate.query(sql, rs -> {
            ResultSetMetaData metaData = rs.getMetaData();
            List<AnalysisResult.ColumnMetadata> metadata = new ArrayList<>();
            int columnCount = metaData.getColumnCount();
            for (int i = 1; i <= columnCount; i++) {
                String columnName = metaData.getColumnLabel(i);
                metadata.add(new AnalysisResult.ColumnMetadata()
                        .setName(columnName)
                        .setDataType(DatabaseSchemaUtils.getColumnType(metaData.getColumnClassName(i), columnName)));
            }
            return metadata;
        });
        return columns == null ? new ArrayList<>() : columns;
    }

    @PreDestroy
    public void close() {
        if (ownedDataSource != null) {
            ownedDataSource.close();
        }
    }
}
