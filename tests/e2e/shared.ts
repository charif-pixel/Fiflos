import { existsSync, readFileSync, writeFileSync } from "node:fs";
export const STATE_FILE = "tests/e2e/.state.json";
export type E2EState = { admin: { id: string; email: string; password: string }; member: { id: string; email: string; password: string } };
export const readState = (): E2EState => JSON.parse(readFileSync(STATE_FILE, "utf8"));
export const writeState = (s: E2EState) => writeFileSync(STATE_FILE, JSON.stringify(s));
export const hasState = () => existsSync(STATE_FILE);
