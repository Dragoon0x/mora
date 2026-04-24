import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import { afterEach, beforeEach } from "vitest";
import { _resetDBPromiseForTests, getDB } from "../src/persistence/db";

async function wipeDB(): Promise<void> {
  // Close any open connection first so the delete request isn't blocked.
  try {
    const db = await getDB();
    db.close();
  } catch {
    // ignore
  }
  _resetDBPromiseForTests();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase("mora");
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

beforeEach(async () => {
  await wipeDB();
});

afterEach(async () => {
  await wipeDB();
});
