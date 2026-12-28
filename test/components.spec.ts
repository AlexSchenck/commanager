import { dialogs, rows, settle } from './support/setup';

import { CardDialogResult } from '../src/app/card/card-dialog-result.enum';
import { CardDialogComponent } from '../src/app/card/card-dialog.component';
import { DatabaseService } from '../src/app/common/database/database.service';
import { DataTranslatorService } from '../src/app/data/data-translator.service';
import { DataService } from '../src/app/data/data.service';
import { DeckDetailResult } from '../src/app/deck/deck-detail-result.enum';
import { DeckDetailComponent } from '../src/app/deck/deck-detail.component';
import { DecksComponent } from '../src/app/deck/decks.component';
import { PlayConfirmComponent } from '../src/app/play/play-confirm.component';
import { PlayItemComponent } from '../src/app/play/play-item.component';
import { PlayComponent } from '../src/app/play/play.component';

describe('Components', () => {
    let data: DataService;
    let router: any;

    beforeEach(() => {
        data = new DataService(new DatabaseService(), new DataTranslatorService());
        router = jasmine.createSpyObj('router', ['navigate', 'navigateByUrl']);
    });

    const addDeck = async (name: string) => (await data.saveDeck({ name }).toPromise()).id;
    const addCard = async (name: string) => (await data.saveCardDefinition({ name }).toPromise()).id;
    const addInstance = async (cardDefinitionId: number, currentDeckId: number = null) =>
        (await data.saveCardInstance({ cardDefinitionId, currentDeckId }).toPromise()).id;

    describe('DeckDetailComponent', () => {
        const open = async (id?: number) => {
            const component = new DeckDetailComponent(data, null, { snapshot: { params: { id } } } as any, router, null);
            component.nameTextField = { nativeElement: { text: ' My Deck ' } } as any;
            component.commanderTextField = { nativeElement: { text: '' } } as any;
            component.colorCheckboxes = [
                { nativeElement: { id: '1', checked: true } },
                { nativeElement: { id: '2', checked: false } },
                { nativeElement: { id: '16', checked: true } }
            ] as any;
            await settle();
            return component;
        };

        it('deletes the deck once confirmed', async () => {
            const id = await addDeck('Deck');
            dialogs.confirm.and.returnValue(Promise.resolve(true));

            (await open(id)).close(DeckDetailResult.Delete);
            await settle();

            expect(rows('SELECT * FROM Deck')).toEqual([]);
            expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
        });

        it('stays on the page when deletion is not confirmed', async () => {
            const id = await addDeck('Deck');
            dialogs.confirm.and.returnValue(Promise.resolve(false));

            (await open(id)).close(DeckDetailResult.Delete);
            await settle();

            expect(rows('SELECT Id FROM Deck')).toEqual([[id]]);
            expect(router.navigateByUrl).not.toHaveBeenCalled();
        });

        it('saves the deck, keeping selected cards that never had a checkbox on screen', async () => {
            const id = await addDeck('Deck');
            const cards = [await addCard('A'), await addCard('B'), await addCard('C')];
            await data.saveCatalogs(id, [cards[0], cards[1]]).toPromise();

            const component = await open(id);
            component.setCatalog(cards[1], false);
            component.setCatalog(cards[2], true);
            component.close(DeckDetailResult.Submit);
            await settle();

            expect(rows('SELECT Id, Name, ColorIdentity FROM Deck')).toEqual([[id, 'My Deck', 17]]);
            expect(rows('SELECT CardDefinitionId FROM Catalog ORDER BY 1')).toEqual([[cards[0]], [cards[2]]]);
            expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
        });

        it('does not accept a blank name', async () => {
            const component = await open();
            component.setSubmitEnabled({ value: '  ' });
            expect(component.isSubmitEnabled).toBe(false);
        });
    });

    it('shows a color identity in WUBRG order', () => {
        const component = new DecksComponent(null, data);
        expect([null, 0, 3, 20, 31].map(colors => component.toColorString(colors))).toEqual(['Colorless', 'Colorless', 'WU', 'BG', 'WUBRG']);
    });

    describe('CardDialogComponent', () => {
        const submit = async (context: any, text: string, selectedIndex: number = 0) => {
            const closeCallback = jasmine.createSpy('closeCallback');
            const component = new CardDialogComponent(data, { context, closeCallback } as any);
            component.cardAutoComplete = { autoCompleteTextView: { text } } as any;
            component.deckListPicker = { nativeElement: { selectedIndex } } as any;
            await settle();
            component.close(CardDialogResult.Submit);
            await settle();
            expect(closeCallback).toHaveBeenCalledWith(CardDialogResult.Submit);
        };
        const cardFor = async (id: number) => (await data.getCardInstanceDetails([id]).toPromise())[0];

        it('adds a card, reusing a definition whatever its casing', async () => {
            const deckId = await addDeck('Deck');
            const cardId = await addCard('Sol Ring');

            await submit({}, ' sol ring ', 1);

            expect(rows('SELECT Id, Name FROM CardDefinition')).toEqual([[cardId, 'Sol Ring']]);
            expect(rows('SELECT CardDefinitionId, CurrentDeckId FROM CardInstance')).toEqual([[cardId, deckId]]);
        });

        it('can fix the casing of the only copy', async () => {
            const cardId = await addCard('sol ring');
            const card = await cardFor(await addInstance(cardId));

            await submit({ card, isOnlyInstanceOfDefinition: true }, 'Sol Ring');

            expect(rows('SELECT Id, Name FROM CardDefinition')).toEqual([[cardId, 'Sol Ring']]);
        });

        it('leaves no unused definition when the only copy becomes another existing card', async () => {
            const otherId = await addCard('Mana Crypt');
            const card = await cardFor(await addInstance(await addCard('Sol Ring')));

            await submit({ card, isOnlyInstanceOfDefinition: true }, 'Mana Crypt');

            expect(rows('SELECT Id, Name FROM CardDefinition')).toEqual([[otherId, 'Mana Crypt']]);
            expect(rows('SELECT CardDefinitionId FROM CardInstance')).toEqual([[otherId]]);
        });

        it('preselects the deck the card is in', async () => {
            await addDeck('First');
            const card = await cardFor(await addInstance(await addCard('Sol Ring'), await addDeck('Second')));

            const component = new CardDialogComponent(data, { context: { card } } as any);
            await settle();

            expect(component.deckItems[component.selectedDeckIndex].toString()).toBe('Second');
        });
    });

    describe('Playing a deck', () => {
        const openItem = async (cardDefinitionId: number, deckId: number) => {
            const item = new PlayItemComponent(data);
            item.cardDefinitionId = cardDefinitionId;
            item.deckId = deckId;
            item.deckListPicker = { nativeElement: { selectedIndex: 0 } } as any;
            item.ngOnInit();
            await settle();
            return item;
        };
        const openPlay = async (deckId: number, items: PlayItemComponent[]) => {
            const play = new PlayComponent(data, { snapshot: { params: { deckId } } } as any, router);
            play.playItems = items as any;
            await settle();
            return play;
        };

        it('offers each location once, collection first', async () => {
            const [deckId, otherId, cardId] = [await addDeck('Deck'), await addDeck('Another'), await addCard('Sol Ring')];
            await addInstance(cardId, otherId);
            await addInstance(cardId, otherId);
            const inCollection = await addInstance(cardId);

            const item = await openItem(cardId, deckId);

            expect(item.deckItems.map(deckItem => deckItem.toString())).toEqual(['Collection', 'Another']);
            expect(item.selectedCardInstanceId).toBe(inCollection);
        });

        it('copes with a card that has no copies', async () => {
            const deckId = await addDeck('Deck');
            const item = await openItem(await addCard('Sol Ring'), deckId);

            (await openPlay(deckId, [item])).submit();

            expect(router.navigate).not.toHaveBeenCalled();
            expect(dialogs.alert.calls.mostRecent().args[0].title).toBe('No cards to move');
        });

        it('says so when every card is already in the deck', async () => {
            const [deckId, cardId] = [await addDeck('Deck'), await addCard('Sol Ring')];
            await addInstance(cardId, deckId);

            (await openPlay(deckId, [await openItem(cardId, deckId)])).submit();

            expect(dialogs.alert.calls.mostRecent().args[0].title).toBe('Deck is ready to play');
        });

        it('moves the chosen cards once confirmed', async () => {
            const [deckId, otherId, cardId] = [await addDeck('Deck'), await addDeck('Another'), await addCard('Sol Ring')];
            const instanceId = await addInstance(cardId, otherId);

            const play = await openPlay(deckId, [await openItem(cardId, deckId)]);
            expect(play.title).toBe('Play: Deck');
            play.submit();
            const { queryParams } = router.navigate.calls.mostRecent().args[1];
            expect(queryParams).toEqual({ deckId, cardInstanceIds: [instanceId] });

            // The router may hand back a lone id as a plain string
            const confirm = new PlayConfirmComponent(data, { snapshot: { queryParams: { deckId: `${deckId}`, cardInstanceIds: `${instanceId}` } } } as any, router);
            confirm.ngOnInit();
            await settle();
            expect(confirm.updates).toEqual([{ deckId: otherId, cardNames: ['Sol Ring'] }]);
            confirm.submit();
            await settle();

            expect(rows('SELECT Id, CurrentDeckId FROM CardInstance')).toEqual([[instanceId, deckId]]);
            expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
        });
    });
});
