// Lets the app's services and components run in plain Node: native modules are replaced with inert stand-ins, and
// nativescript-sqlite with an in-memory SQLite database exposing the parts of its API that the app uses
declare const require: any;
declare const global: any;

Object.assign(global, require('tslib')); // noEmitHelpers is on, as NativeScript provides these at runtime
require('reflect-metadata');

const initSqlJs = require('sql.js');
const Module = require('module');

let SQL: any;
let database: any;

class FakeSqlite {
    constructor() {
        return Promise.resolve(this) as any;
    }

    public execSQL(sql: string, params?: any[]): Promise<number> {
        try {
            // The Android plugin binds every parameter as a string
            database.run(sql, params && params.map(param => param === null || param === undefined ? null : param.toString()));
        } catch (error) {
            return Promise.reject(error);
        }

        const statement = sql.trim().slice(0, 7).toLowerCase();
        if (statement === 'insert ') return Promise.resolve(rows('SELECT last_insert_rowid()')[0][0]);
        if (statement === 'update ' || statement === 'delete ') return Promise.resolve(rows('SELECT changes()')[0][0]);
        return Promise.resolve(null);
    }

    public all(sql: string): Promise<any[][]> {
        try {
            return Promise.resolve(rows(sql));
        } catch (error) {
            return Promise.reject(error);
        }
    }

    public close(): Promise<void> {
        return Promise.resolve();
    }
}

export const dialogs = {
    alert: jasmine.createSpy('alert'),
    confirm: jasmine.createSpy('confirm')
};

const originalLoad = Module._load;
Module._load = function(request: string): any {
    if (request === 'nativescript-sqlite') return FakeSqlite;
    if (request === 'tns-core-modules/ui/dialogs') return dialogs;
    if (request.indexOf('observable-array') !== -1) return { ObservableArray: Array };
    if (/^(nativescript-|tns-core-modules|@nstudio\/)/.test(request)) {
        return new Proxy({}, { get: () => class { constructor(public text?: string) { } } });
    }
    return originalLoad.apply(this, arguments);
};

/** Reads straight from the database, bypassing the app */
export const rows = (sql: string): any[][] => {
    const result = database.exec(sql);
    return result.length > 0 ? result[0].values : [];
};

/** Writes straight to the database, bypassing the app */
export const run = (sql: string): void => {
    database.run(sql);
};

/** Lets pending promises, and the observables made from them, finish */
export const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 5));

beforeAll(async () => SQL = await initSqlJs());

beforeEach(() => {
    database = new SQL.Database(); // Foreign keys are off by default, as they are on a device
    dialogs.alert.calls.reset();
    dialogs.confirm.calls.reset();
    spyOn(console, 'log');
});
