import { expect } from 'chai';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);

/** @type {typeof import('mysql2/promise')} */
const mysql = require('mysql2/promise');
/** @type {typeof import('supertest')} */
const request = require('supertest');

/**
 * Profile data as serialized in the HTTP JSON response.
 * @typedef {{success: true, profile: {id: number, name: string, email: string, created_at: string}}} ProfileResponseBody
 */

// Integration tests must be explicitly enabled
const integrationSuite =
    process.env.RUN_DB_INTEGRATION === '1'
        ? describe
        : describe.skip;

integrationSuite('Notes App API Integration Tests', function () {

    this.timeout(20000);

    /** @type {import('mysql2/promise').Connection | undefined} */
    let adminConnection;

    /** @type {import('mysql2/promise').Pool | undefined} */
    let db;

    /** @type {import('express').Application | undefined} */
    let app;

    function getApp() {
        if (!app) {
            throw new Error('Test application is not initialized.');
        }

        return app;
    }

    function getDatabase() {
        if (!db) {
            throw new Error('Test database is not initialized.');
        }

        return db;
    }

    const testDatabase =
        'notes_integration_test_' +
        randomBytes(6).toString('hex');

    const password = 'TestPass123!';
    const frontendOrigin = 'http://localhost:5174';

    before(async function () {

        if (
            require.cache[
                require.resolve('../../src/config/database')
            ]
        ) {
            throw new Error(
                'Run integration tests in a separate process.'
            );
        }

        require('dotenv').config();

        const host = process.env.DB_HOST || 'localhost';

        if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
            throw new Error(
                'Integration tests require a local database server.'
            );
        }

        adminConnection = await mysql.createConnection({
            host,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            port: Number(process.env.DB_PORT || 3306)
        });

        // Create a separate temporary database
        await adminConnection.query(
            'CREATE DATABASE `' + testDatabase + '` ' +
            'CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci'
        );

        await adminConnection.query(
            'USE `' + testDatabase + '`'
        );

        const schema = readFileSync(
            new URL(
                '../../database/schema.sql',
                import.meta.url
            ),
            'utf8'
        );

        const statements = schema
            .replace(/^\s*--.*$/gm, '')
            .split(';')
            .map(statement => statement.trim())
            .filter(Boolean);

        const tableStatements = statements.filter(
            statement =>
                /^CREATE TABLE IF NOT EXISTS (users|notes)\s*\(/i
                    .test(statement)
        );

        expect(tableStatements).to.have.lengthOf(2);

        for (const statement of tableStatements) {
            await adminConnection.query(statement);
        }

        // Temporary configuration for the test process
        process.env.DB_NAME = testDatabase;
        process.env.JWT_SECRET =
            randomBytes(32).toString('hex');

        process.env.LOG_LEVEL = 'silent';
        process.env.FRONTEND_ORIGIN = frontendOrigin;

        db = require('../../src/config/database');
        app = require('../../src/server');

        const [selectedResult] = await getDatabase().query(
            'SELECT DATABASE() AS database_name'
        );

        /** @type {Array<import('mysql2').RowDataPacket & { database_name: string }>} */
        const selected = /** @type {Array<import('mysql2').RowDataPacket & { database_name: string }>} */ (selectedResult);

        expect(selected[0].database_name)
            .to.equal(testDatabase);
    });

    after(async function () {
        try {
            if (db) {
                await db.end();
            }
        } finally {
            if (adminConnection) {
                try {
                    await adminConnection.query(
                        'DROP DATABASE IF EXISTS `' +
                        testDatabase + '`'
                    );

                    console.log(
                        'Temporary integration database removed.'
                    );
                } finally {
                    await adminConnection.end();
                }
            }
        }
    });

    async function createAccount() {
        const email =
            'integration-' +
            randomBytes(8).toString('hex') +
            '@example.com';

        const registration = await request(getApp())
            .post('/api/auth/register')
            .send({
                name: 'Integration Test User',
                email,
                password
            });

        expect(registration.status).to.equal(201);

        const login = await request(getApp())
            .post('/api/auth/login')
            .send({ email, password });

        expect(login.status).to.equal(200);
        expect(login.body.token).to.be.a('string');

        return {
            id: registration.body.user.id,
            email,
            token: 'Bearer ' + login.body.token
        };
    }

    it('should return a successful health response', async function () {
        const response = await request(getApp())
            .get('/api/health');

        expect(response.status).to.equal(200);
        expect(response.body.success).to.equal(true);
    });

    it('should return 404 for unknown endpoints', async function () {
        const response = await request(getApp())
            .get('/api/unknown');

        expect(response.status).to.equal(404);
        expect(response.body.success).to.equal(false);
    });

    it('should return 400 for malformed JSON', async function () {
        const response = await request(getApp())
            .post('/api/auth/register')
            .set('Content-Type', 'application/json')
            .send('{"name":');

        expect(response.status).to.equal(400);

        expect(response.body.message).to.equal(
            'Invalid JSON request body.'
        );
    });

    it('should reject requests without authentication', async function () {
        const response = await request(getApp())
            .get('/api/notes');

        expect(response.status).to.equal(401);
        expect(response.body.success).to.equal(false);
    });

    it('should reject invalid JWT tokens', async function () {
        const response = await request(getApp())
            .get('/api/notes')
            .set('Authorization', 'Bearer invalid-token');

        expect(response.status).to.equal(401);
    });

    it('should register and authenticate users securely', async function () {

        const user = await createAccount();

        const [passwordResult] = await getDatabase().execute(
            'SELECT password FROM users WHERE id = ?',
            [user.id]
        );

        /** @type {typeof import('bcryptjs')} */
        const bcrypt = require('bcryptjs');

        const rows = /** @type {Array<import('mysql2').RowDataPacket & { password: string }>} */ (passwordResult);

        expect(rows).to.have.lengthOf(1);
        expect(rows[0].password).not.to.equal(password);

        expect(
            await bcrypt.compare(password, rows[0].password)
        ).to.equal(true);

        const duplicate = await request(getApp())
            .post('/api/auth/register')
            .send({
                name: 'Duplicate User',
                email: user.email,
                password
            });

        expect(duplicate.status).to.equal(409);

        const wrongLogin = await request(getApp())
            .post('/api/auth/login')
            .send({
                email: user.email,
                password: 'WrongPassword123!'
            });

        expect(wrongLogin.status).to.equal(401);

        const login = await request(getApp())
            .post('/api/auth/login')
            .send({
                email: user.email,
                password
            });

        expect(login.status).to.equal(200);

        expect(login.body.user)
            .not.to.have.property('password');
    });

    it('should support complete note CRUD and prevent cross-user access', async function () {

        const owner = await createAccount();
        const otherUser = await createAccount();

        // Create note
        const created = await request(getApp())
            .post('/api/notes')
            .set('Authorization', owner.token)
            .send({
                title: 'Integration Test Note',
                content: '<p>Original content</p>'
            });

        expect(created.status).to.equal(201);

        const noteId = created.body.note.id;

        expect(created.body.note.user_id)
            .to.equal(owner.id);

        // Retrieve all notes
        const allNotes = await request(getApp())
            .get('/api/notes')
            .set('Authorization', owner.token);

        expect(allNotes.status).to.equal(200);
        expect(allNotes.body.count).to.equal(1);

        // Retrieve a single note
        const single = await request(getApp())
            .get('/api/notes/' + noteId)
            .set('Authorization', owner.token);

        expect(single.status).to.equal(200);
        expect(single.body.note.id).to.equal(noteId);

        // Update the note
        const updatedContent =
            '<p><strong>Updated content</strong></p>';

        const updated = await request(getApp())
            .put('/api/notes/' + noteId)
            .set('Authorization', owner.token)
            .send({
                title: 'Updated Note',
                content: updatedContent
            });

        expect(updated.status).to.equal(200);

        // Verify cross-user access protection
        const otherNotes = await request(getApp())
            .get('/api/notes')
            .set('Authorization', otherUser.token);

        expect(otherNotes.status).to.equal(200);
        expect(otherNotes.body.count).to.equal(0);
        expect(otherNotes.body.notes).to.deep.equal([]);

        const crossRead = await request(getApp())
            .get('/api/notes/' + noteId)
            .set('Authorization', otherUser.token);

        expect(crossRead.status).to.equal(404);

        expect(crossRead.body).to.deep.equal({
            success: false,
            message: 'Note not found.'
        });

        const crossUpdate = await request(getApp())
            .put('/api/notes/' + noteId)
            .set('Authorization', otherUser.token)
            .send({
                title: 'Unauthorized update',
                content: 'Unauthorized content'
            });

        expect(crossUpdate.status).to.equal(404);

        const crossDelete = await request(getApp())
            .delete('/api/notes/' + noteId)
            .set('Authorization', otherUser.token);

        expect(crossDelete.status).to.equal(404);

        const ownerCheck = await request(getApp())
            .get('/api/notes/' + noteId)
            .set('Authorization', owner.token);

        expect(ownerCheck.status).to.equal(200);

        expect(ownerCheck.body.note.title)
            .to.equal('Updated Note');

        expect(ownerCheck.body.note.content)
            .to.equal(updatedContent);

        // Delete the note
        const deleted = await request(getApp())
            .delete('/api/notes/' + noteId)
            .set('Authorization', owner.token);

        expect(deleted.status).to.equal(200);

        const missing = await request(getApp())
            .get('/api/notes/' + noteId)
            .set('Authorization', owner.token);

        expect(missing.status).to.equal(404);
    });

    it('should reject invalid note inputs', async function () {

        const user = await createAccount();

        const invalidTitle = await request(getApp())
            .post('/api/notes')
            .set('Authorization', user.token)
            .send({
                title: '   ',
                content: 'Test'
            });

        expect(invalidTitle.status).to.equal(400);

        const oversizedTitle = await request(getApp())
            .post('/api/notes')
            .set('Authorization', user.token)
            .send({
                title: 'a'.repeat(256)
            });

        expect(oversizedTitle.status).to.equal(400);

        const invalidContent = await request(getApp())
            .post('/api/notes')
            .set('Authorization', user.token)
            .send({
                title: 'Valid title',
                content: 123
            });

        expect(invalidContent.status).to.equal(400);

        const notes = await request(getApp())
            .get('/api/notes')
            .set('Authorization', user.token);

        expect(notes.status).to.equal(200);
        expect(notes.body.count).to.equal(0);
    });

    // Security and validation regression tests

    it('should allow CORS for the configured frontend origin', async function () {

        const response = await request(getApp())
            .get('/api/health')
            .set('Origin', frontendOrigin);

        expect(response.status).to.equal(200);

        expect(response.headers['access-control-allow-origin'])
            .to.equal(frontendOrigin);

        const preflight = await request(getApp())
            .options('/api/notes')
            .set('Origin', frontendOrigin)
            .set('Access-Control-Request-Method', 'POST')
            .set(
                'Access-Control-Request-Headers',
                'authorization, content-type'
            );

        expect(preflight.status).to.equal(204);

        expect(preflight.headers['access-control-allow-origin'])
            .to.equal(frontendOrigin);

        expect(preflight.headers['access-control-allow-methods'])
            .to.include('POST');

        expect(preflight.headers['access-control-allow-headers'])
            .to.include('authorization');
    });

    it('should not grant CORS permission to unapproved origins', async function () {

        const unapprovedOrigin =
            'https://unapproved.example.com';

        const response = await request(getApp())
            .get('/api/health')
            .set('Origin', unapprovedOrigin);

        expect(response.headers)
            .not.to.have.property(
                'access-control-allow-origin'
            );

        const preflight = await request(getApp())
            .options('/api/notes')
            .set('Origin', unapprovedOrigin)
            .set('Access-Control-Request-Method', 'POST');

        expect(preflight.headers)
            .not.to.have.property(
                'access-control-allow-origin'
            );
    });

    it('should not expose Express framework information', async function () {

        const response = await request(getApp())
            .get('/api/health');

        expect(response.status).to.equal(200);

        expect(response.headers)
            .not.to.have.property('x-powered-by');
    });

    it('should reject invalid email addresses', async function () {

        const invalidEmails = [
            'invalidemail',
            '@example.com',
            'user@',
            'user@example',
            'user@.com',
            'user@example.',
            'user@@example.com',
            'user name@example.com'
        ];

        for (const email of invalidEmails) {

            const response = await request(getApp())
                .post('/api/auth/register')
                .send({
                    name: 'Invalid Email Test',
                    email,
                    password
                });

            expect(
                response.status,
                `Email: ${email}`
            ).to.equal(400);

            expect(response.body.message).to.equal(
                'Please enter a valid email address.'
            );
        }
    });


    it('persists pin and unpin status without changing note content or modification time', async function () {
        const owner = await createAccount();
        const created = await request(getApp()).post('/api/notes')
            .set('Authorization', owner.token).send({ title: 'Pin test', content: 'Keep this' });
        expect(created.status).to.equal(201);
        expect(created.body.note.is_pinned).to.equal(0);
        const path = '/api/notes/' + created.body.note.id;
        const original = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(original.status).to.equal(200);
        expect(original.body.note.is_pinned).to.equal(0);

        for (const pinned of [true, true, false, false]) {
            const changed = await request(getApp()).patch(path + '/pin')
                .set('Authorization', owner.token).send({ is_pinned: pinned });
            expect(changed.status).to.equal(200);
            const current = await request(getApp()).get(path).set('Authorization', owner.token);
            expect(current.status).to.equal(200);
            expect(current.body.note).to.deep.equal({ ...original.body.note, is_pinned: pinned ? 1 : 0 });
            const list = await request(getApp()).get('/api/notes').set('Authorization', owner.token);
            expect(list.status).to.equal(200);
            expect(list.body.notes).to.deep.equal([current.body.note]);
        }
    });

    it('rejects unauthorized, cross-user, and missing-note pin requests', async function () {
        const owner = await createAccount();
        const other = await createAccount();
        const created = await request(getApp()).post('/api/notes')
            .set('Authorization', owner.token).send({ title: 'Private pin test' });
        expect(created.status).to.equal(201);
        const path = '/api/notes/' + created.body.note.id;
        const unauthenticated = await request(getApp()).patch(path + '/pin').send({ is_pinned: true });
        expect(unauthenticated.status).to.equal(401);
        const denied = await request(getApp()).patch(path + '/pin')
            .set('Authorization', other.token).send({ is_pinned: true });
        expect(denied.status).to.equal(404);
        expect(denied.body).to.deep.equal({ success: false, message: 'Note not found.' });
        const missing = await request(getApp()).patch('/api/notes/2147483647/pin')
            .set('Authorization', owner.token).send({ is_pinned: true });
        expect(missing.status).to.equal(404);
        expect(missing.body).to.deep.equal(denied.body);
        const current = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(current.status).to.equal(200);
        expect(current.body.note.is_pinned).to.equal(0);
    });

    it('rejects invalid pin values and malformed IDs without changing stored status', async function () {
        const owner = await createAccount();
        const created = await request(getApp()).post('/api/notes')
            .set('Authorization', owner.token).send({ title: 'Invalid pin test' });
        expect(created.status).to.equal(201);
        const path = '/api/notes/' + created.body.note.id;
        for (const body of [{}, { is_pinned: 1 }, { is_pinned: 'true' }, { is_pinned: null }]) {
            const invalid = await request(getApp()).patch(path + '/pin')
                .set('Authorization', owner.token).send(body);
            expect(invalid.status).to.equal(400);
        }
        const malformed = await request(getApp()).patch(path + 'suffix/pin')
            .set('Authorization', owner.token).send({ is_pinned: true });
        expect(malformed.status).to.equal(400);
        const current = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(current.status).to.equal(200);
        expect(current.body.note.is_pinned).to.equal(0);
    });

    it('migrates legacy notes in the isolated test database without losing data', async function () {
        const owner = await createAccount();
        const created = await request(getApp()).post('/api/notes')
            .set('Authorization', owner.token).send({ title: 'Legacy note', content: 'Preserve me' });
        expect(created.status).to.equal(201);
        const path = '/api/notes/' + created.body.note.id;
        const original = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(original.status).to.equal(200);

        /** @type {typeof import('../../src/config/notePinMigration.js')} */
        const { migrateNotePinning } = require('../../src/config/notePinMigration');
        const connection = await getDatabase().getConnection();
        try {
            const [selected] = /** @type {[Array<import('mysql2').RowDataPacket & { database_name: string }>, import('mysql2').FieldPacket[]]} */ (
                await connection.query('SELECT DATABASE() AS database_name')
            );
            expect(selected[0].database_name).to.equal(testDatabase);
            expect(await migrateNotePinning(connection)).to.equal(false);
            // Recreate the legacy column layout only inside the disposable test schema.
            await connection.query('ALTER TABLE notes DROP COLUMN is_pinned');
            expect(await migrateNotePinning(connection)).to.equal(true);
            expect(await migrateNotePinning(connection)).to.equal(false);
        } finally {
            connection.release();
        }
        const restored = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(restored.status).to.equal(200);
        expect(restored.body.note).to.deep.equal(original.body.note);
    });
    it('migrates legacy organization fields in the isolated database, preserving existing records and pin status', async function () {
        const owner = await createAccount();
        const created = await request(getApp()).post('/api/notes')
            .set('Authorization', owner.token).send({ title: 'Legacy organization', content: 'Preserve this' });
        expect(created.status).to.equal(201);
        expect(created.body.note.category).to.equal(null);
        expect(created.body.note.tags).to.deep.equal([]);
        const path = '/api/notes/' + created.body.note.id;
        const pin = await request(getApp()).patch(path + '/pin').set('Authorization', owner.token).send({ is_pinned: true });
        expect(pin.status).to.equal(200);
        const original = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(original.status).to.equal(200);
        /** @type {typeof import('../../src/config/noteOrganizationMigration.js')} */
        const { migrateNoteOrganization } = require('../../src/config/noteOrganizationMigration');
        const connection = await getDatabase().getConnection();
        try {
            const [selected] = /** @type {[Array<import('mysql2').RowDataPacket & { database_name: string }>, import('mysql2').FieldPacket[]]} */ (
                await connection.query('SELECT DATABASE() AS database_name')
            );
            expect(selected[0].database_name).to.equal(testDatabase);
            expect(await migrateNoteOrganization(connection)).to.equal(false);
            await connection.query('ALTER TABLE notes DROP COLUMN category, DROP COLUMN tags_json');
            expect(await migrateNoteOrganization(connection)).to.equal(true);
            expect(await migrateNoteOrganization(connection)).to.equal(false);
        } finally {
            connection.release();
        }
        const restored = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(restored.status).to.equal(200);
        expect(restored.body.note).to.deep.equal(original.body.note);
        expect(restored.body.note.is_pinned).to.equal(1);
    });

    it('creates, replaces and clears categories and tags, preserving content, timestamps and pin status', async function () {
        const owner = await createAccount();
        const created = await request(getApp()).post('/api/notes').set('Authorization', owner.token).send({
            title: 'Organized note', content: '<p>Content</p>', category: ' University ', tags: ['FYP', ' fyp ', 'Research']
        });
        expect(created.status).to.equal(201);
        expect(created.body.note.category).to.equal('University');
        expect(created.body.note.tags).to.deep.equal(['FYP', 'Research']);
        expect(created.body.note).not.to.have.property('tags_json');
        const path = '/api/notes/' + created.body.note.id;
        const pinned = await request(getApp()).patch(path + '/pin').set('Authorization', owner.token).send({ is_pinned: true });
        expect(pinned.status).to.equal(200);
        const original = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(original.status).to.equal(200);
        expect(original.body.note.category).to.equal('University');
        expect(original.body.note.tags).to.deep.equal(['FYP', 'Research']);
        const labels = { category: 'Internship', tags: ['Work', 'Tasks'] };
        for (const assignment of [labels, labels, { category: null, tags: [] }]) {
            const changed = await request(getApp()).patch(path + '/organization').set('Authorization', owner.token).send(assignment);
            expect(changed.status).to.equal(200);
            const current = await request(getApp()).get(path).set('Authorization', owner.token);
            expect(current.status).to.equal(200);
            expect(current.body.note).to.deep.equal({ ...original.body.note, ...assignment });
            const list = await request(getApp()).get('/api/notes').set('Authorization', owner.token);
            expect(list.status).to.equal(200);
            expect(list.body.notes).to.deep.equal([current.body.note]);
        }
        const restored = await request(getApp()).patch(path + '/organization').set('Authorization', owner.token).send(labels);
        expect(restored.status).to.equal(200);
        const edited = await request(getApp()).put(path).set('Authorization', owner.token).send({ title: 'Edited title', content: 'Edited' });
        expect(edited.status).to.equal(200);
        const current = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(current.status).to.equal(200);
        expect(current.body.note).to.include({ category: labels.category, title: 'Edited title', is_pinned: 1 });
        expect(current.body.note.tags).to.deep.equal(labels.tags);
    });

    it('protects organization labels from unauthenticated and cross-user access', async function () {
        const owner = await createAccount();
        const other = await createAccount();
        const labels = { category: 'Private', tags: ['Private tag'] };
        const created = await request(getApp()).post('/api/notes').set('Authorization', owner.token).send({ title: 'Private labels', ...labels });
        expect(created.status).to.equal(201);
        const path = '/api/notes/' + created.body.note.id;
        const update = { category: null, tags: [] };
        const unauthorized = await request(getApp()).patch(path + '/organization').send(update);
        expect(unauthorized.status).to.equal(401);
        const denied = await request(getApp()).patch(path + '/organization').set('Authorization', other.token).send(update);
        expect(denied.status).to.equal(404);
        const missing = await request(getApp()).patch('/api/notes/2147483647/organization').set('Authorization', owner.token).send(update);
        expect(missing.status).to.equal(404);
        expect(missing.body).to.deep.equal(denied.body);
        const otherList = await request(getApp()).get('/api/notes').set('Authorization', other.token);
        expect(otherList.body.notes).to.deep.equal([]);
        const current = await request(getApp()).get(path).set('Authorization', owner.token);
        expect(current.body.note.category).to.equal(labels.category);
        expect(current.body.note.tags).to.deep.equal(labels.tags);
    });

    it('rejects invalid organization input and IDs without storing changes', async function () {
        const owner = await createAccount();
        const invalidCreate = await request(getApp()).post('/api/notes').set('Authorization', owner.token).send({ title: 'Invalid note', tags: [1] });
        expect(invalidCreate.status).to.equal(400);
        const created = await request(getApp()).post('/api/notes').set('Authorization', owner.token).send({ title: 'Valid note' });
        expect(created.status).to.equal(201);
        const path = '/api/notes/' + created.body.note.id;
        for (const body of [{}, { category: 'Work' }, { category: 'a'.repeat(61), tags: [] }, { category: null, tags: [1] }]) {
            const invalid = await request(getApp()).patch(path + '/organization').set('Authorization', owner.token).send(body);
            expect(invalid.status).to.equal(400);
        }
        const malformed = await request(getApp()).patch(path + 'suffix/organization').set('Authorization', owner.token).send({ category: null, tags: [] });
        expect(malformed.status).to.equal(400);
        const list = await request(getApp()).get('/api/notes').set('Authorization', owner.token);
        expect(list.body.count).to.equal(1);
        expect(list.body.notes[0].category).to.equal(null);
        expect(list.body.notes[0].tags).to.deep.equal([]);
    });

    it('requires authentication for all profile operations', async function () {
        const client = request(getApp());
        expect((await client.get('/api/auth/profile')).status).to.equal(401);
        expect((await client.patch('/api/auth/profile').send({})).status).to.equal(401);
        expect((await client.patch('/api/auth/profile/password').send({})).status).to.equal(401);
    });

    it('reads and updates only the authenticated profile and rejects invalid or duplicate details', async function () {
        const owner = await createAccount();
        const other = await createAccount();
        const client = request(getApp());
        const url = '/api/auth/profile';
        const before = await client.get(url).set('Authorization', owner.token);
        expect(before.status).to.equal(200);
        /** @type {ProfileResponseBody} */
        const beforeBody = before.body;
        expect(beforeBody.success).to.equal(true);
        expect(beforeBody.profile).to.have.all.keys('id', 'name', 'email', 'created_at');
        expect(beforeBody.profile.id).to.equal(owner.id);
        expect(beforeBody.profile.name).to.be.a('string');
        expect(beforeBody.profile.email).to.be.a('string');
        expect(beforeBody.profile.created_at).to.be.a('string');
        expect(Number.isNaN(Date.parse(beforeBody.profile.created_at))).to.equal(false);
        const input = { name: 'Updated User', email: 'changed-' + owner.id + '@example.com', currentPassword: password };
        const invalid = await client.patch(url).set('Authorization', owner.token).send({ ...input, email: 'bad' });
        expect(invalid.status).to.equal(400);
        const wrong = await client.patch(url).set('Authorization', owner.token).send({ ...input, currentPassword: 'WrongPass123!' });
        expect(wrong.status).to.equal(403);
        const duplicate = await client.patch(url).set('Authorization', owner.token).send({ ...input, email: other.email });
        expect(duplicate.status).to.equal(409);
        const updated = await client.patch(url).set('Authorization', owner.token).send({ ...input, id: other.id, name: ' Updated User ', email: input.email.toUpperCase() });
        expect(updated.status).to.equal(200);
        /** @type {ProfileResponseBody} */
        const updatedBody = updated.body;
        expect(updatedBody.profile).to.deep.equal({ ...beforeBody.profile, name: input.name, email: input.email });
        const saved = await client.get(url).set('Authorization', owner.token);
        expect(saved.status).to.equal(200);
        /** @type {ProfileResponseBody} */
        const savedBody = saved.body;
        expect(savedBody.profile).to.deep.equal(updatedBody.profile);
        const untouched = await client.get(url).set('Authorization', other.token);
        expect(untouched.status).to.equal(200);
        /** @type {ProfileResponseBody} */
        const untouchedBody = untouched.body;
        expect(untouchedBody.profile.email).to.equal(other.email);
        expect((await client.post('/api/auth/login').send({ email: owner.email, password })).status).to.equal(401);
        expect((await client.post('/api/auth/login').send({ email: input.email, password })).status).to.equal(200);
    });

    it('changes passwords only after verifying the current password', async function () {
        const owner = await createAccount();
        const client = request(getApp());
        const url = '/api/auth/profile/password';
        const newPassword = 'UpdatedPass456!';
        expect((await client.patch(url).set('Authorization', owner.token).send({ currentPassword: password, newPassword: 'short' })).status).to.equal(400);
        expect((await client.patch(url).set('Authorization', owner.token).send({ currentPassword: 'WrongPass123!', newPassword })).status).to.equal(403);
        const updated = await client.patch(url).set('Authorization', owner.token).send({ currentPassword: password, newPassword });
        expect(updated.status).to.equal(200);
        expect((await client.post('/api/auth/login').send({ email: owner.email, password })).status).to.equal(401);
        expect((await client.post('/api/auth/login').send({ email: owner.email, password: newPassword })).status).to.equal(200);
    });
});
