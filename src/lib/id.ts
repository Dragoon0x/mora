import { customAlphabet } from "nanoid";

const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";

const projectIdGen = customAlphabet(alphabet, 12);
const nodeIdGen = customAlphabet(alphabet, 10);
const edgeIdGen = customAlphabet(alphabet, 10);
const assetIdGen = customAlphabet(alphabet, 14);
const portIdGen = customAlphabet(alphabet, 6);

export const newProjectId = (): string => `p_${projectIdGen()}`;
export const newNodeId = (): string => `n_${nodeIdGen()}`;
export const newEdgeId = (): string => `e_${edgeIdGen()}`;
export const newAssetId = (): string => `a_${assetIdGen()}`;
export const newPortId = (): string => `pt_${portIdGen()}`;
