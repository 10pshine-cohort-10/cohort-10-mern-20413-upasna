import type { FieldPacket, ResultSetHeader } from 'mysql2';

export interface MockResponse {
    statusCode: number | undefined;
    body: Record<string, unknown> | undefined;
    status(code: number): MockResponse;
    json(data: Record<string, unknown>): MockResponse;
}

// Model tests return only the driver fields actually consumed by the model.
export interface DatabaseDouble<Row> {
    execute(
        sql: string,
        parameters: (string | number | null)[]
    ): Promise<[Row[] | Partial<Pick<ResultSetHeader, 'insertId' | 'affectedRows'>>, FieldPacket[]]>;
}
