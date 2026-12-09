const mysql = require('mysql2/promise');
require('dotenv').config();
const { migrateNoteOrganization } = require('../src/config/noteOrganizationMigration');

class MigrationPreflightError extends Error {}

async function main() {
    if (!process.argv.includes('--apply')) {
        throw new MigrationPreflightError('Use --apply after backing up the configured database.');
    }

    const host = process.env.DB_HOST || 'localhost';
    const database = process.env.DB_NAME;
    const port = Number(process.env.DB_PORT || 3306);

    if (!database || !['localhost', '127.0.0.1', '::1'].includes(host)) {
        throw new MigrationPreflightError('Migration requires an explicitly configured local database.');
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new MigrationPreflightError('Invalid database port.');
    }

    const connection = await mysql.createConnection({
        host, database, port,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD
    });

    try {
        const changed = await migrateNoteOrganization(connection);
        console.log(changed ? 'Note organization columns added.' : 'Note organization columns already exist.');
    } finally {
        await connection.end();
    }
}

main().catch(error => {
    console.error(error instanceof MigrationPreflightError
        ? error.message
        : 'Note organization migration failed. Check the database configuration and permissions.');
    process.exitCode = 1;
});
