package org.openwes.ai.core.validation;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SqlSafetyValidatorTest {

    @Test
    void allowsSimpleSelect() {
        assertDoesNotThrow(() -> SqlSafetyValidator.validate("SELECT * FROM w_container LIMIT 10"));
    }

    @Test
    void allowsCountAndCaseInsensitiveSelect() {
        assertDoesNotThrow(() -> SqlSafetyValidator.validate("SeLeCt COUNT(*) AS n FROM u_user WHERE status = 1"));
    }

    @Test
    void allowsSelectWithCteAndUnion() {
        assertDoesNotThrow(() -> SqlSafetyValidator.validate(
                "WITH active AS (SELECT id FROM u_user WHERE status = 1) SELECT id FROM active"));
        assertDoesNotThrow(() -> SqlSafetyValidator.validate(
                "SELECT id FROM w_container UNION ALL SELECT id FROM w_location"));
    }

    @Test
    void allowsSingleTrailingSemicolon() {
        assertDoesNotThrow(() -> SqlSafetyValidator.validate("SELECT 1;"));
    }

    @Test
    void rejectsEmptyAndNull() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(null));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("   "));
    }

    @Test
    void rejectsDrop() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("DROP TABLE u_user"));
    }

    @Test
    void rejectsDelete() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("DELETE FROM u_user WHERE id = 1"));
    }

    @Test
    void rejectsUpdate() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("UPDATE u_user SET name = 'x' WHERE id = 1"));
    }

    @Test
    void rejectsInsert() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(
                "INSERT INTO u_user (account, name) VALUES ('a', 'b')"));
    }

    @Test
    void rejectsAlterTruncateCreateGrantRevokeCall() {
        for (String sql : new String[]{
                "ALTER TABLE u_user ADD COLUMN x INT",
                "TRUNCATE TABLE u_user",
                "CREATE TABLE evil (id INT)",
                "GRANT ALL ON *.* TO 'a'@'%'",
                "REVOKE ALL ON *.* FROM 'a'@'%'",
                "CALL some_procedure()"
        }) {
            assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(sql), sql);
        }
    }

    @Test
    void rejectsSelectIntoOutfile() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(
                "SELECT * FROM u_user INTO OUTFILE '/tmp/users.txt'"));
    }

    @Test
    void rejectsSelectIntoDumpfile() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(
                "SELECT * FROM u_user INTO DUMPFILE '/tmp/users.bin'"));
    }

    @Test
    void rejectsSelectIntoVariable() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(
                "SELECT account INTO @account FROM u_user LIMIT 1"));
    }

    @Test
    void rejectsLoadFile() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(
                "SELECT LOAD_FILE('/etc/passwd')"));
    }

    @Test
    void rejectsSleepAndBenchmark() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT SLEEP(60)"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT BENCHMARK(1000000, MD5('x'))"));
    }

    @Test
    void rejectsForUpdateAndLockInShareMode() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT * FROM u_user FOR UPDATE"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate(
                "SELECT * FROM u_user LOCK IN SHARE MODE"));
    }

    @Test
    void rejectsMultipleStatements() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT 1; DROP TABLE u_user"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT 1; SELECT 2"));
    }

    @Test
    void rejectsCommentBypass() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT * FROM u_user -- comment"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT/* bypass */ * FROM u_user"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT /*!50000 * FROM u_user */"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SELECT * FROM u_user # comment"));
    }

    @Test
    void rejectsNonSelectStatements() {
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SHOW TABLES"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("SET @x = 1"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("USE mysql"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("REPLACE INTO u_user (id) VALUES (1)"));
        assertThrows(IllegalArgumentException.class, () -> SqlSafetyValidator.validate("MERGE INTO u_user KEY(id) VALUES(1)"));
    }
}
