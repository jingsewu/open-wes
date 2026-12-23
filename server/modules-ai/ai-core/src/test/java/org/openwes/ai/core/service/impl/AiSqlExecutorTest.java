package org.openwes.ai.core.service.impl;

import org.junit.jupiter.api.Test;
import org.openwes.ai.api.dto.AnalysisResult;
import org.openwes.ai.core.config.AiSqlProperties;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;

import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class AiSqlExecutorTest {

    @Test
    void rejectsMaliciousSqlBeforeTouchingJdbc() {
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        AiSqlExecutor executor = new AiSqlExecutor(jdbcTemplate);

        for (String sql : new String[]{
                "DROP TABLE u_user",
                "DELETE FROM u_user",
                "SELECT 1; DROP TABLE u_user",
                "SELECT * FROM u_user INTO OUTFILE '/tmp/x'"
        }) {
            assertThrows(IllegalArgumentException.class, () -> executor.queryForList(sql), sql);
            assertThrows(IllegalArgumentException.class, () -> executor.getColumnMetadata(sql), sql);
        }
        verifyNoInteractions(jdbcTemplate);
    }

    @Test
    void executesValidSelectOnJdbcTemplate() {
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        List<Map<String, Object>> rows = List.of(Map.of("n", 1));
        when(jdbcTemplate.queryForList("SELECT 1 AS n")).thenReturn(rows);

        AiSqlExecutor executor = new AiSqlExecutor(jdbcTemplate);

        assertEquals(rows, executor.queryForList("SELECT 1 AS n"));
        verify(jdbcTemplate).queryForList("SELECT 1 AS n");
    }

    @Test
    @SuppressWarnings("unchecked")
    void buildsColumnMetadataFromResultSet() throws Exception {
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        ResultSet resultSet = mock(ResultSet.class);
        ResultSetMetaData metaData = mock(ResultSetMetaData.class);
        when(metaData.getColumnCount()).thenReturn(2);
        when(metaData.getColumnLabel(1)).thenReturn("id");
        when(metaData.getColumnClassName(1)).thenReturn("java.lang.Long");
        when(metaData.getColumnLabel(2)).thenReturn("create_time");
        when(metaData.getColumnClassName(2)).thenReturn("java.sql.Timestamp");
        when(resultSet.getMetaData()).thenReturn(metaData);
        when(jdbcTemplate.query(eq("SELECT id, create_time FROM w_container"), any(ResultSetExtractor.class)))
                .thenAnswer(invocation -> {
                    ResultSetExtractor<List<AnalysisResult.ColumnMetadata>> extractor = invocation.getArgument(1);
                    return extractor.extractData(resultSet);
                });

        AiSqlExecutor executor = new AiSqlExecutor(jdbcTemplate);
        List<AnalysisResult.ColumnMetadata> columns = executor.getColumnMetadata("SELECT id, create_time FROM w_container");

        assertEquals(2, columns.size());
        assertEquals("id", columns.get(0).getName());
        assertEquals("NUMBER", columns.get(0).getDataType());
        assertEquals("create_time", columns.get(1).getName());
        assertEquals("TIMESTAMP", columns.get(1).getDataType());
    }

    @Test
    void appliesTimeoutAndMaxRowsFromProperties() {
        AiSqlProperties properties = new AiSqlProperties();
        properties.setQueryTimeoutSeconds(12);
        properties.setMaxRows(345);

        JdbcTemplate template = AiSqlExecutor.configure(new JdbcTemplate(), properties);

        assertEquals(12, template.getQueryTimeout());
        assertEquals(345, template.getMaxRows());
    }

    @Test
    void defaultsToDisabledWithPlanLimits() {
        AiSqlProperties properties = new AiSqlProperties();
        assertFalse(properties.isEnabled());
        assertEquals(30, properties.getQueryTimeoutSeconds());
        assertEquals(1000, properties.getMaxRows());
        assertEquals(10, properties.getRateLimitPerMinute());
    }
}
