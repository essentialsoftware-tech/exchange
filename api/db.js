import { sql } from '@vercel/postgres';

export async function selectOne(table, conditions) {
    const keys = Object.keys(conditions);
    const where = keys.map((key, i) => `${key} = $${i + 1}`).join(' and ');
    const values = keys.map((key) => conditions[key]);
    const result = await sql.query(`select * from public.${table} where ${where} limit 1`, values);
    return result.rows[0] || null;
}

export async function selectRows(table, conditions = {}, orderBy = null) {
    const keys = Object.keys(conditions);
    let query = `select * from public.${table}`;
    const values = [];
    if (keys.length) {
        const where = keys.map((key, i) => `${key} = $${i + 1}`).join(' and ');
        query += ` where ${where}`;
        values.push(...keys.map((key) => conditions[key]));
    }
    if (orderBy) {
        query += ` order by ${orderBy}`;
    }
    const result = await sql.query(query, values);
    return result.rows;
}

export async function countRows(table, conditions = {}) {
    const keys = Object.keys(conditions);
    let query = `select count(*)::int as count from public.${table}`;
    const values = [];
    if (keys.length) {
        const where = keys.map((key, i) => `${key} = $${i + 1}`).join(' and ');
        query += ` where ${where}`;
        values.push(...keys.map((key) => conditions[key]));
    }
    const result = await sql.query(query, values);
    return Number(result.rows[0]?.count || 0);
}

export async function insertRow(table, row) {
    const keys = Object.keys(row);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
    const values = keys.map((key) => row[key]);
    const result = await sql.query(
        `insert into public.${table} (${keys.join(', ')}) values (${placeholders}) returning *`,
        values
    );
    return result.rows[0];
}

export async function updateRow(table, conditions, row) {
    const setKeys = Object.keys(row);
    const conditionKeys = Object.keys(conditions);
    const setClause = setKeys.map((key, i) => `${key} = $${i + 1}`).join(', ');
    const whereClause = conditionKeys
        .map((key, i) => `${key} = $${setKeys.length + i + 1}`)
        .join(' and ');
    const values = [...setKeys.map((key) => row[key]), ...conditionKeys.map((key) => conditions[key])];
    const result = await sql.query(
        `update public.${table} set ${setClause} where ${whereClause} returning *`,
        values
    );
    return result.rows;
}

export async function deleteRow(table, conditions) {
    const keys = Object.keys(conditions);
    const where = keys.map((key, i) => `${key} = $${i + 1}`).join(' and ');
    const values = keys.map((key) => conditions[key]);
    await sql.query(`delete from public.${table} where ${where}`, values);
}
