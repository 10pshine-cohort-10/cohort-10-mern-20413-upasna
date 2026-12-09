/**
 * Add optional organization fields to legacy notes without dropping data.
 * Run with the application stopped and after a backup.
 * @param {import('mysql2/promise').Connection} connection
 * @returns {Promise<boolean>}
 */
async function migrateNoteOrganization(connection) {
    const [columns] = /** @type {[(import('mysql2').RowDataPacket & { COLUMN_NAME: string })[], import('mysql2').FieldPacket[]]} */ (
        await connection.execute(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notes'
               AND COLUMN_NAME IN ('category', 'tags_json')`
        )
    );
    const names = new Set(columns.map(column => column.COLUMN_NAME));
    if (names.has('category') && names.has('tags_json')) {
        return false;
    }
    // The SQL variants are fixed strings, never user input.
    if (!names.has('category') && !names.has('tags_json')) {
        await connection.execute('ALTER TABLE notes ADD COLUMN category VARCHAR(60) DEFAULT NULL, ADD COLUMN tags_json TEXT NULL');
    } else if (!names.has('category')) {
        await connection.execute('ALTER TABLE notes ADD COLUMN category VARCHAR(60) DEFAULT NULL');
    } else {
        await connection.execute('ALTER TABLE notes ADD COLUMN tags_json TEXT NULL');
    }
    return true;
}

module.exports = { migrateNoteOrganization };
