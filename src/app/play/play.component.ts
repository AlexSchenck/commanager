import { Component, OnDestroy, QueryList, ViewChildren } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { RouterExtensions } from 'nativescript-angular/router';
import { alert } from 'tns-core-modules/ui/dialogs';

import { ICatalog } from '../catalog/catalog.interface';
import { SubscriptionComponent } from '../common/subscriptions/subscription.component';
import { DataService } from '../data/data.service';
import { IDeck } from '../deck/deck.interface';
import { PlayItemComponent } from './play-item.component';

@Component({
    selector: 'ns-play',
    moduleId: module.id,
    styleUrls: ['./play.component.css'],
    templateUrl: './play.component.html'
})
export class PlayComponent extends SubscriptionComponent implements OnDestroy {
    public catalogs: ICatalog[];
    public deck: IDeck;
    public deckId: number;
    public hasCatalogs: boolean;
    public get title(): string { return this.deck ? `Play: ${this.deck.name}` : 'Play'; }

    @ViewChildren('playItem') public playItems: QueryList<PlayItemComponent>;

    constructor(
        private _dataService: DataService,
        private _route: ActivatedRoute,
        private _routerExtensions: RouterExtensions
    ) {
        super();

        this.deckId = +this._route.snapshot.params.deckId;
        this.hasCatalogs = false;

        this.subscriptions.push(this._dataService.getDeck(this.deckId).subscribe(deck => {
            this.deck = deck;
        }));
        this.subscriptions.push(this._dataService.getCatalogsForDeck(this.deckId).subscribe(catalogs => {
            this.catalogs = catalogs;
            this.hasCatalogs = catalogs.length > 0;
        }));
    }

    public submit(): void {
        const selectedCardInstanceIds: number[] = this.playItems.map(playItem => playItem.selectedCardInstanceId).filter(id => !!id);

        if (selectedCardInstanceIds.length === 0) {
            const isComplete = !this.playItems.some(item => !item.isInDeck);
            alert({
                title: isComplete ? 'Deck is ready to play' : 'No cards to move',
                message: isComplete ?
                    'All shared cards needed for this deck are already included.' :
                    'There are no copies of the missing cards. You can add them under Manage Shared Cards.',
                okButtonText: 'OK'
            });
            return;
        }

        const queryParams = { deckId: this.deckId, cardInstanceIds: selectedCardInstanceIds };
        this._routerExtensions.navigate(['playConfirm'], { queryParams });
    }
}
