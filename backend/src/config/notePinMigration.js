/**
 * Add pin status to an existing notes table without recreating it.
 * Run migrations with the application stopped and after a backup.
 * @param {import('mysql2/promise').Connection} connection
 * @returns {Promise<boolean>} Whether the schema changed.
 */
async function migrateNotePinning(connection) {
    const [columns] = /** @type {[import('mysql2').RowDataPacket[], import('mysql2').FieldPacket[]]} */ (
        await connection.execute(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'notes' AND COLUMN_NAME = 'is_pinned'`
        )
    );

    if (columns.length > 0) {
        return false;
    }

    await connection.execute(
        'ALTER TABLE notes ADD COLUMN is_pinned TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER content'
    );

    return true;
}

module.exports = { migrateNotePinning };
