import { rows, run, settle } from './support/setup';

import { DatabaseTable } from '../src/app/common/database/database-table.enum';
import { DatabaseService } from '../src/app/common/database/database.service';
import { DataTranslatorService } from '../src/app/data/data-translator.service';
import { DataService } from '../src/app/data/data.service';

describe('DataService', () => {
    let database: DatabaseService;
    let data: DataService;

    beforeEach(() => {
        database = new DatabaseService();
        data = new DataService(database, new DataTranslatorService());
    });

    it('can be used straight away on first launch, before the tables exist', async () => {
        expect(await data.getAllCardInstanceDetails().toPromise()).toEqual([]);
    });

    it('saves and updates decks', async () => {
        const deck = await data.saveDeck({ id: null, name: "Urza's Deck", commander: 'Urza', colorIdentity: 2 }).toPromise();
        await data.saveDeck({ id: deck.id, name: 'Renamed', commander: 'Urza', colorIdentity: 3 }).toPromise();

        expect(await data.getAllDecks().toPromise()).toEqual([{ id: deck.id, name: 'Renamed', commander: 'Urza', colorIdentity: 3 }]);
    });

    it('returns cards to the collection and drops the shared card list when a deck is deleted', async () => {
        const deck = await data.saveDeck({ name: 'Deck' }).toPromise();
        const card = await data.saveCardDefinition({ name: 'Sol Ring' }).toPromise();
        await data.saveCardInstance({ cardDefinitionId: card.id, currentDeckId: deck.id }).toPromise();
        await data.saveCatalogs(deck.id, [card.id]).toPromise();

        await data.deleteDeck(deck.id).toPromise();

        expect(rows('SELECT CurrentDeckId FROM CardInstance')).toEqual([[null]]);
        expect(rows('SELECT * FROM Catalog')).toEqual([]);
    });

    it('drops a deleted card definition from every deck', async () => {
        const deck = await data.saveDeck({ name: 'Deck' }).toPromise();
        const card = await data.saveCardDefinition({ name: 'Sol Ring' }).toPromise();
        await data.saveCatalogs(deck.id, [card.id]).toPromise();

        await data.deleteCardDefinition(card.id).toPromise();

        expect(await data.getCatalogsForDeck(deck.id).toPromise()).toEqual([]);
    });

    it('moves card instances in place', async () => {
        const deck = await data.saveDeck({ name: 'Deck' }).toPromise();
        const card = await data.saveCardDefinition({ name: 'Sol Ring' }).toPromise();
        const first = await data.saveCardInstance({ cardDefinitionId: card.id, currentDeckId: null }).toPromise();
        const second = await data.saveCardInstance({ cardDefinitionId: card.id, currentDeckId: null }).toPromise();

        const next = jasmine.createSpy('next');
        data.saveCardInstances([first, second].map(instance => ({ ...instance, currentDeckId: deck.id }))).subscribe(next);
        await settle();

        expect(next).toHaveBeenCalledTimes(1);
        expect(rows('SELECT Id, CurrentDeckId FROM CardInstance')).toEqual([[first.id, deck.id], [second.id, deck.id]]);
    });

    it('treats an empty list of ids as matching nothing', async () => {
        await data.saveDeck({ name: 'Deck' }).toPromise();

        expect(await data.getCardInstanceDetails([]).toPromise()).toEqual([]);
        expect(await database.delete(DatabaseTable.Deck, []).toPromise()).toBe(0);
        expect(rows('SELECT Name FROM Deck')).toEqual([['Deck']]);
    });

    it('repairs dangling references left by versions without foreign keys', async () => {
        await database.initialize().toPromise();
        run('PRAGMA foreign_keys = OFF');
        run("INSERT INTO Deck (Id, Name) VALUES (1, 'Deck')");
        run("INSERT INTO CardDefinition (Id, Name) VALUES (1, 'Sol Ring')");
        run('INSERT INTO CardInstance (Id, CardDefinitionId, CurrentDeckId) VALUES (1, 1, 1), (2, 1, 99), (3, 99, 1), (4, 1, NULL)');
        run('INSERT INTO Catalog (Id, CardDefinitionId, DeckId) VALUES (1, 1, 1), (2, 99, 1), (3, 1, 99)');

        await new DatabaseService().initialize().toPromise();

        expect(rows('SELECT Id, CurrentDeckId FROM CardInstance ORDER BY Id')).toEqual([[1, 1], [2, null], [4, null]]);
        expect(rows('SELECT Id FROM Catalog')).toEqual([[1]]);
    });

    it('reopens after being closed', async () => {
        await data.saveDeck({ name: 'Deck' }).toPromise();
        await database.close().toPromise();

        expect((await data.getAllDecks().toPromise()).length).toBe(1);
    });
});
