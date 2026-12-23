package org.openwes.ai.core.validation;

import net.sf.jsqlparser.parser.CCJSqlParserUtil;
import net.sf.jsqlparser.statement.Statement;
import net.sf.jsqlparser.statement.Statements;
import net.sf.jsqlparser.statement.select.Select;
import org.apache.commons.lang3.StringUtils;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Rejects anything but a single read-only SELECT statement before it reaches the database.
 *
 * <p>This is the first line of defence for AI-generated SQL. It is intentionally strict:
 * comments, multiple statements, locking reads and any statement that can write to disk or
 * mutate data are rejected. Treating false positives (rare for analytics queries) as failures
 * is acceptable; false negatives are not.
 */
public final class SqlSafetyValidator {

    /** Strip string literals and quoted identifiers before looking for structural keywords. */
    private static final Pattern QUOTED_TEXT = Pattern.compile(
            "'(?:[^'\\\\]|\\\\.)*'|\"(?:[^\"\\\\]|\\\\.)*\"|`(?:[^`\\\\]|\\\\.)*`");

    private static final List<Pattern> FORBIDDEN_PATTERNS = List.of(
            // SELECT ... INTO OUTFILE / DUMPFILE / @variable writes to disk or session state.
            Pattern.compile("\\bINTO\\b"),
            Pattern.compile("\\bLOAD_FILE\\s*\\("),
            // Time-consuming functions make the query endpoint a denial-of-service vector.
            Pattern.compile("\\bSLEEP\\s*\\("),
            Pattern.compile("\\bBENCHMARK\\s*\\("),
            Pattern.compile("\\bGET_LOCK\\s*\\("),
            // Locking reads take locks on production data.
            Pattern.compile("\\bFOR\\s+UPDATE\\b"),
            Pattern.compile("\\bLOCK\\s+IN\\s+SHARE\\s+MODE\\b")
    );

    private SqlSafetyValidator() {
    }

    public static void validate(String sql) {
        if (StringUtils.isBlank(sql)) {
            throw new IllegalArgumentException("SQL must not be empty");
        }
        if (sql.indexOf('\0') >= 0) {
            throw new IllegalArgumentException("SQL must not contain NUL bytes");
        }

        String withoutQuotedText = QUOTED_TEXT.matcher(sql).replaceAll("''");

        if (withoutQuotedText.contains("/*") || withoutQuotedText.contains("--") || withoutQuotedText.contains("#")) {
            throw new IllegalArgumentException("SQL comments are not allowed");
        }

        String upper = withoutQuotedText.toUpperCase();
        for (Pattern pattern : FORBIDDEN_PATTERNS) {
            if (pattern.matcher(upper).find()) {
                throw new IllegalArgumentException("SQL contains a forbidden construct: " + pattern.pattern());
            }
        }

        String trimmed = sql.trim();
        String withoutTrailingSemicolon = trimmed.endsWith(";")
                ? trimmed.substring(0, trimmed.length() - 1).trim()
                : trimmed;
        if (withoutTrailingSemicolon.contains(";")) {
            throw new IllegalArgumentException("Only a single SQL statement is allowed");
        }

        Statement statement;
        try {
            Statements statements = CCJSqlParserUtil.parseStatements(sql);
            List<Statement> list = statements.getStatements();
            if (list == null || list.size() != 1) {
                throw new IllegalArgumentException("Only a single SQL statement is allowed");
            }
            statement = list.get(0);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("SQL could not be parsed: " + e.getMessage());
        }

        if (!(statement instanceof Select)) {
            throw new IllegalArgumentException("Only SELECT statements are allowed");
        }
    }
}
