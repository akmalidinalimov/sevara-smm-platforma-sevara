import type { FactoryHandler, FactoryJob } from "./core";
import * as bank from "./bank";
import * as ishlab from "./ishlab";
import * as learn from "./learn";
import * as yordamchi from "./yordamchi";
import * as goyalar from "./goyalar"; // v2.7-port P1

import * as kontent from "./kontent"; // v2.7-port P2
import * as kuzatuv from "./kuzatuv"; // v2.7-port P5

import * as jamoa from "./jamoa"; // v2.7-port P6

/** Modullar ro'yxati — yangi modul qo'shilsa shu yerga bitta qator. */
const MODULES = [bank, ishlab, learn, yordamchi, goyalar, kontent, kuzatuv, jamoa];
export const HANDLERS: Record<string, FactoryHandler> = Object.assign({}, ...MODULES.map((m) => m.handlers));
export const JOBS: FactoryJob[] = MODULES.flatMap((m) => m.jobs);
