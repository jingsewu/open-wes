#!/bin/bash
# Creates least-privilege MySQL accounts after the schema seed scripts have run.
# The MySQL image only executes this on a fresh data directory.
set -e

mysql -u root -p"${MYSQL_ROOT_PASSWORD}" <<-EOSQL
    CREATE USER IF NOT EXISTS '${MYSQL_APP_USER}'@'%' IDENTIFIED BY '${MYSQL_APP_PASSWORD}';
    GRANT SELECT, INSERT, UPDATE, DELETE ON openwes.* TO '${MYSQL_APP_USER}'@'%';

    CREATE USER IF NOT EXISTS '${MYSQL_MIGRATION_USER}'@'%' IDENTIFIED BY '${MYSQL_MIGRATION_PASSWORD}';
    GRANT ALL PRIVILEGES ON openwes.* TO '${MYSQL_MIGRATION_USER}'@'%';

    CREATE USER IF NOT EXISTS '${MYSQL_NACOS_USER}'@'%' IDENTIFIED BY '${MYSQL_NACOS_PASSWORD}';
    GRANT ALL PRIVILEGES ON nacos_config.* TO '${MYSQL_NACOS_USER}'@'%';

    FLUSH PRIVILEGES;
EOSQL
