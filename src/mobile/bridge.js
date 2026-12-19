// Android counterpart of PremovedDrill/shell/local/bridge.js + the ipcMain handler in main.js:
// the same methods and the same { ok, value } / { ok: false, code, message } answers, so the page's
// AgentBridgeService works unchanged.

import { MOBILE_VERSION } from './version';
import { coded } from './store.js';

export class Bridge {
	constructor({ store, engines, native }) {
		this.store = store;
		this.engines = engines;
		this.native = native;
		this.listeners = new Map();
	}

	emit(event, data) {
		for (const handler of [...(this.listeners.get(event) ?? [])]) {
			try {
				handler(data);
			} catch (error) {
				console.error(`A handler of ${event} failed`, error);
			}
		}
	}

	on(event, handler) {
		const handlers = this.listeners.get(event) ?? new Set();
		handlers.add(handler);
		this.listeners.set(event, handlers);
		return () => handlers.delete(handler);
	}

	async request(method, params) {
		const started = performance.now();
		try {
			return { ok: true, value: await this.handle(String(method), params ?? {}) };
		} catch (error) {
			return {
				ok: false,
				code: error && error.code ? error.code : 'FAILED',
				message: error && error.message ? error.message : String(error),
			};
		} finally {
			// Where the time goes, for chrome://inspect (the console of the app's page).
			console.info(`[timing] ${method} ${Math.round(performance.now() - started)} ms`);
		}
	}

	async handle(method, params) {
		const table = this.table();
		// Own properties only: guards against dispatching to constructor/toString on the table.
		const call = Object.hasOwn(table, method) ? table[method] : null;
		if (!call) {
			throw coded('UNKNOWN_METHOD', `No such method: ${method}`);
		}
		return call(params);
	}

	table() {
		return {
			'agent.hello': () => ({
				agent: 'PremovedDrill',
				version: MOBILE_VERSION,
				protocol: 1,
				paired: true,
				bridge: 'embedded',
			}),

			'store.location': () => this.store.location(),
			'store.choose': () => this.chooseFolder(),
			// The folder is in the device's storage: there is no file manager to show it in.
			'store.reveal': () => true,

			'folder.shelf': ({ kind, color }) => this.store.shelf(kind, color ?? null),
			'folder.create': ({ kind, color, name, icon }) => this.store.createCollection(kind, color ?? null, name, icon),
			'folder.read': ({ collectionId }) => this.store.read(collectionId),
			'folder.adopt': (params) => this.store.adopt(params),
			'folder.rename': ({ collectionId, name }) => this.store.rename(collectionId, name),
			'folder.remove': ({ collectionId }) => this.store.remove(collectionId),
			'folder.pair': ({ collectionId, cloudId }) => this.store.pair(collectionId, cloudId ?? null),
			'folder.icon': ({ collectionId, icon }) => this.store.setIcon(collectionId, icon),
			'folder.order': ({ ids }) => this.store.setOrder(ids),
			'folder.write': ({ collectionId, pgn }) => this.store.write(collectionId, pgn),
			'folder.synced': ({ collectionId, digest }) => this.store.markSynced(collectionId, digest ?? null),
			'folder.append': ({ collectionId, pgn, itemType }) => this.store.append(collectionId, pgn, { itemType }),
			'folder.entryReplace': ({ id, pgn }) => this.store.replaceEntry(id, pgn),
			'folder.entryRemove': ({ id }) => this.store.removeEntry(id),
			'folder.entriesRemove': ({ ids, expected }) => this.store.removeEntries(ids, expected ?? null),
			'folder.entries': ({ collectionId }) => this.store.entries(collectionId),
			'folder.details': ({ collectionId }) => this.store.details(collectionId),
			'folder.entry': async ({ id }) => {
				const entry = await this.store.entry(id);
				if (!entry) {
					throw coded('NOT_FOUND', 'That file is no longer in the folder');
				}
				return entry;
			},

			'engine.list': () => this.engines.list(),
			'engine.choose': () => {
				throw coded('FAILED', 'On Android only the engines shipped with the app can be used.');
			},
			'engine.remove': () => {
				throw coded('FAILED', 'The engines shipped with the app cannot be removed.');
			},
			'engine.open': ({ engineId }) => this.engines.open(engineId),
			'engine.send': ({ sessionId, command }) => {
				this.engines.send(sessionId, command);
				return true;
			},
			'engine.close': ({ sessionId }) => {
				this.engines.close(sessionId);
				return true;
			},
		};
	}

	// As on the desktop, the parent folder is picked and PremovedPrep/ is created inside it. The system
	// picker opens on Documents, so one tap ("Use this folder") keeps everything in Documents/PremovedPrep.
	async chooseFolder() {
		const picked = await this.native.folderPick();
		if (!picked.picked) {
			return this.store.location();
		}
		this.store.forgetFolder();
		return this.store.ensure();
	}
}
