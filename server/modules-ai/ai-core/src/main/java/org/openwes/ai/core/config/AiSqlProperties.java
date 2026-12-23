package org.openwes.ai.core.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Safety settings for AI-generated SQL analysis.
 *
 * <p>{@code enabled} defaults to false: production deployments must opt in explicitly. The
 * connection used for AI queries should be a dedicated read-only database account configured via
 * {@code readonly-db-url/username/password}; when it is not configured the application data source
 * is used (still protected by {@code SqlSafetyValidator} and the timeout/row limits below).
 */
@Component
@ConfigurationProperties(prefix = "ai.sql-analysis")
@Getter
@Setter
public class AiSqlProperties {

    private boolean enabled = false;

    private int queryTimeoutSeconds = 30;

    private int maxRows = 1000;

    private int rateLimitPerMinute = 10;

    private String readonlyDbUrl = "";

    private String readonlyDbUsername = "";

    private String readonlyDbPassword = "";

    private int readonlyPoolSize = 5;
}
