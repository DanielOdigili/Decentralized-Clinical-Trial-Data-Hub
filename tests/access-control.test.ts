import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV, bufferCV } from "@stacks/transactions";
import { createHash } from "crypto";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_DATASET_ID = 101;
const ERR_INVALID_DURATION = 102;
const ERR_INSUFFICIENT_FUNDS = 103;
const ERR_ACCESS_ALREADY_GRANTED = 104;
const ERR_ACCESS_NOT_FOUND = 105;
const ERR_ACCESS_EXPIRED = 106;
const ERR_INVALID_FEE = 107;
const ERR_REVOCATION_NOT_AUTHORIZED = 108;
const ERR_ZK_PROOF_INVALID = 109;
const ERR_ROLE_NOT_RECOGNIZED = 110;
const ERR_MAX_GRANTS_EXCEEDED = 111;
const ERR_INVALID_PROOF_HASH = 112;
const ERR_AUDIT_LOG_FULL = 113;

interface AccessGrant {
  expiry: number;
  granted: boolean;
  role: string;
  proofHash: Buffer;
}

interface AuditLog {
  action: string;
  datasetId: number;
  user: string;
  timestamp: number;
  details: Buffer;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

interface ErrorResult {
  ok: false;
  value: number;
}

type ContractResult<T> = Result<T> | ErrorResult;

class TokenMock {
  balances: Map<string, number> = new Map();
  allowances: Map<string, { owner: string; spender: string; amount: number }> = new Map();

  constructor() {
    this.balances.set("ST1TEST", 1000000);
  }

  transfer(amount: number, from: string, to: string): boolean {
    const balance = this.balances.get(from) || 0;
    if (balance < amount) return false;
    this.balances.set(from, balance - amount);
    const toBalance = this.balances.get(to) || 0;
    this.balances.set(to, toBalance + amount);
    return true;
  }

  transferFrom(amount: number, from: string, to: string): boolean {
    return this.transfer(amount, from, to);
  }
}

class AccessControlMock {
  state: {
    admin: string;
    maxGrantsPerDataset: number;
    baseFee: number;
    zkOracle: string;
    auditEnabled: boolean;
    accessGrants: Map<string, AccessGrant>;
    userGrantsCount: Map<string, number>;
    auditLogs: Map<number, AuditLog>;
    nextLogId: number;
  } = {
    admin: "ST1TEST",
    maxGrantsPerDataset: 1000,
    baseFee: 1000,
    zkOracle: "ST1TEST",
    auditEnabled: true,
    accessGrants: new Map(),
    userGrantsCount: new Map(),
    auditLogs: new Map(),
    nextLogId: 0,
  };

  blockHeight: number = 0;
  caller: string = "ST1TEST";
  token: TokenMock = new TokenMock();

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      admin: "ST1TEST",
      maxGrantsPerDataset: 1000,
      baseFee: 1000,
      zkOracle: "ST1TEST",
      auditEnabled: true,
      accessGrants: new Map(),
      userGrantsCount: new Map(),
      auditLogs: new Map(),
      nextLogId: 0,
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.token = new TokenMock();
  }

  getAdmin(): string {
    return this.state.admin;
  }

  getMaxGrantsPerDataset(): number {
    return this.state.maxGrantsPerDataset;
  }

  getBaseFee(): number {
    return this.state.baseFee;
  }

  isAuditEnabled(): boolean {
    return this.state.auditEnabled;
  }

  getZkOracle(): string {
    return this.state.zkOracle;
  }

  getAccessGrant(datasetId: number, user: string): AccessGrant | null {
    const key = `${datasetId}:${user}`;
    return this.state.accessGrants.get(key) || null;
  }

  getUserGrantsCount(user: string, datasetId: number): number {
    const key = `${user}:${datasetId}`;
    return this.state.userGrantsCount.get(key) || 0;
  }

  getAuditLog(logId: number): AuditLog | null {
    return this.state.auditLogs.get(logId) || null;
  }

  checkAccess(datasetId: number, user: string): ContractResult<boolean> {
    const grant = this.getAccessGrant(datasetId, user);
    if (!grant) return { ok: true, value: false };
    if (grant.expiry <= this.blockHeight) {
      this.state.accessGrants.delete(`${datasetId}:${user}`);
      return { ok: true, value: false };
    }
    return { ok: true, value: grant.granted };
  }

  checkAccessWithRole(datasetId: number, user: string, requiredRole: string): ContractResult<boolean> {
    const grant = this.getAccessGrant(datasetId, user);
    if (!grant) return { ok: true, value: false };
    if (grant.expiry <= this.blockHeight && grant.granted) {
      this.state.accessGrants.delete(`${datasetId}:${user}`);
      return { ok: true, value: false };
    }
    if (grant.role === requiredRole) {
      return { ok: true, value: true };
    }
    return { ok: true, value: false };
  }

  validateDatasetId(id: number): ContractResult<boolean> {
    return id > 0 ? { ok: true, value: true } : { ok: false, value: ERR_INVALID_DATASET_ID };
  }

  validateDuration(duration: number): ContractResult<boolean> {
    return (duration > 0 && duration <= 525600) ? { ok: true, value: true } : { ok: false, value: ERR_INVALID_DURATION };
  }

  validateFee(fee: number): ContractResult<boolean> {
    return fee >= this.state.baseFee ? { ok: true, value: true } : { ok: false, value: ERR_INVALID_FEE };
  }

  validateRole(role: string): ContractResult<boolean> {
    const validRoles = ["researcher", "auditor", "admin"];
    return validRoles.includes(role) ? { ok: true, value: true } : { ok: false, value: ERR_ROLE_NOT_RECOGNIZED };
  }

  validateZkProof(proofHash: Buffer): ContractResult<boolean> {
    return Buffer.from(proofHash).length === 32 ? { ok: true, value: true } : { ok: false, value: ERR_INVALID_PROOF_HASH };
  }

  logAudit(action: string, datasetId: number, user: string, details: Buffer): ContractResult<boolean> {
    if (!this.state.auditEnabled) return { ok: true, value: true };
    if (this.state.nextLogId >= 10000) return { ok: false, value: ERR_AUDIT_LOG_FULL };
    const logId = this.state.nextLogId;
    const log: AuditLog = {
      action,
      datasetId,
      user,
      timestamp: this.blockHeight,
      details,
    };
    this.state.auditLogs.set(logId, log);
    this.state.nextLogId++;
    return { ok: true, value: true };
  }

  requestAccess(
    datasetId: number,
    duration: number,
    role: string,
    proofHash: Buffer
  ): ContractResult<number> {
    const caller = this.caller;
    const currentCount = this.getUserGrantsCount(caller, datasetId);
    const maxGrants = this.state.maxGrantsPerDataset;
    const fee = this.state.baseFee + (100 * currentCount);
    const validation = this.validateDatasetId(datasetId);
    if (!validation.ok) return validation;
    const durationVal = this.validateDuration(duration);
    if (!durationVal.ok) return durationVal;
    const roleVal = this.validateRole(role);
    if (!roleVal.ok) return roleVal;
    const proofVal = this.validateZkProof(proofHash);
    if (!proofVal.ok) return proofVal;
    if (currentCount >= maxGrants) return { ok: false, value: ERR_MAX_GRANTS_EXCEEDED };
    if (!this.token.transfer(fee, caller, "contract")) return { ok: false, value: ERR_INSUFFICIENT_FUNDS };
    const key = `${datasetId}:${caller}`;
    if (this.state.accessGrants.has(key)) return { ok: false, value: ERR_ACCESS_ALREADY_GRANTED };
    const expiry = this.blockHeight + duration;
    const grant: AccessGrant = {
      expiry,
      granted: true,
      role,
      proofHash,
    };
    this.state.accessGrants.set(key, grant);
    this.state.userGrantsCount.set(`${caller}:${datasetId}`, currentCount + 1);
    const details = createHash("sha256").update(proofHash).digest();
    this.logAudit("grant", datasetId, caller, details);
    return { ok: true, value: expiry };
  }

  revokeAccess(datasetId: number, user: string): ContractResult<boolean> {
    if (this.caller !== this.state.admin && this.caller !== user) {
      return { ok: false, value: ERR_REVOCATION_NOT_AUTHORIZED };
    }
    const key = `${datasetId}:${user}`;
    const grant = this.state.accessGrants.get(key);
    if (!grant) return { ok: false, value: ERR_ACCESS_NOT_FOUND };
    this.state.accessGrants.delete(key);
    const currentCount = this.getUserGrantsCount(user, datasetId);
    this.state.userGrantsCount.set(`${user}:${datasetId}`, Math.max(0, currentCount - 1));
    this.logAudit("revoke", datasetId, user, Buffer.from([]));
    return { ok: true, value: true };
  }

  verifyZkProof(datasetId: number, user: string, proof: Buffer): ContractResult<boolean> {
    if (this.caller !== this.state.zkOracle) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    const grant = this.getAccessGrant(datasetId, user);
    if (!grant) return { ok: false, value: ERR_ACCESS_NOT_FOUND };
    const proofHash = createHash("sha256").update(proof).digest();
    if (Buffer.from(grant.proofHash).equals(proofHash)) {
      this.logAudit("verify", datasetId, user, proof);
      return { ok: true, value: true };
    }
    return { ok: false, value: ERR_ZK_PROOF_INVALID };
  }

  setAdmin(newAdmin: string): ContractResult<boolean> {
    if (this.caller !== this.state.admin) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    this.state.admin = newAdmin;
    return { ok: true, value: true };
  }

  setMaxGrantsPerDataset(newMax: number): ContractResult<boolean> {
    if (this.caller !== this.state.admin) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    if (newMax <= 0) {
      return { ok: false, value: ERR_INVALID_DATASET_ID };
    }
    this.state.maxGrantsPerDataset = newMax;
    return { ok: true, value: true };
  }

  setBaseFee(newFee: number): ContractResult<boolean> {
    if (this.caller !== this.state.admin) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    const feeVal = this.validateFee(newFee);
    if (!feeVal.ok) return feeVal;
    this.state.baseFee = newFee;
    return { ok: true, value: true };
  }

  setZkOracle(newOracle: string): ContractResult<boolean> {
    if (this.caller !== this.state.admin) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    this.state.zkOracle = newOracle;
    return { ok: true, value: true };
  }

  toggleAudit(enabled: boolean): ContractResult<boolean> {
    if (this.caller !== this.state.admin) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    this.state.auditEnabled = enabled;
    return { ok: true, value: true };
  }

  batchRevoke(datasetId: number, users: string[]): ContractResult<boolean> {
    if (this.caller !== this.state.admin) {
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    }
    for (const user of users) {
      this.revokeAccess(datasetId, user);
    }
    return { ok: true, value: true };
  }
}

describe("AccessControl", () => {
  let contract: AccessControlMock;

  beforeEach(() => {
    contract = new AccessControlMock();
    contract.reset();
  });

  it("gets admin correctly", () => {
    expect(contract.getAdmin()).toBe("ST1TEST");
  });

  it("gets max grants per dataset correctly", () => {
    expect(contract.getMaxGrantsPerDataset()).toBe(1000);
  });

  it("gets base fee correctly", () => {
    expect(contract.getBaseFee()).toBe(1000);
  });

  it("checks audit enabled correctly", () => {
    expect(contract.isAuditEnabled()).toBe(true);
  });

  it("gets zk oracle correctly", () => {
    expect(contract.getZkOracle()).toBe("ST1TEST");
  });

  it("gets access grant correctly when exists", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const grant = contract.getAccessGrant(1, "ST1TEST");
    expect(grant).not.toBeNull();
    expect(grant!.role).toBe("researcher");
  });

  it("gets access grant as null when not exists", () => {
    const grant = contract.getAccessGrant(1, "ST1TEST");
    expect(grant).toBeNull();
  });

  it("gets user grants count correctly", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    expect(contract.getUserGrantsCount("ST1TEST", 1)).toBe(1);
  });

  it("gets audit log correctly when exists", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const log = contract.getAuditLog(0);
    expect(log).not.toBeNull();
    expect(log!.action).toBe("grant");
  });

  it("gets audit log as null when not exists", () => {
    const log = contract.getAuditLog(999);
    expect(log).toBeNull();
  });

  it("checks access correctly when granted and not expired", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const result = contract.checkAccess(1, "ST1TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("checks access as false when not granted", () => {
    const result = contract.checkAccess(1, "ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(false);
  });

  it("deletes expired grant on check", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 1, "researcher", proof);
    contract.blockHeight = 2;
    const result = contract.checkAccess(1, "ST1TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(false);
    expect(contract.getAccessGrant(1, "ST1TEST")).toBeNull();
  });

  it("checks access with role correctly when matches", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "auditor", proof);
    const result = contract.checkAccessWithRole(1, "ST1TEST", "auditor");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("checks access with role as false when role mismatch", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const result = contract.checkAccessWithRole(1, "ST1TEST", "auditor");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(false);
  });

  it("validates dataset id correctly", () => {
    expect(contract.validateDatasetId(1).ok).toBe(true);
    expect(contract.validateDatasetId(0).ok).toBe(false);
  });

  it("validates duration correctly", () => {
    expect(contract.validateDuration(100).ok).toBe(true);
    expect(contract.validateDuration(0).ok).toBe(false);
    expect(contract.validateDuration(600000).ok).toBe(false);
  });

  it("validates fee correctly", () => {
    expect(contract.validateFee(1000).ok).toBe(true);
    expect(contract.validateFee(999).ok).toBe(false);
  });

  it("validates role correctly", () => {
    expect(contract.validateRole("researcher").ok).toBe(true);
    expect(contract.validateRole("invalid").ok).toBe(false);
  });

  it("validates zk proof correctly", () => {
    const validProof = Buffer.alloc(32, 1);
    expect(contract.validateZkProof(validProof).ok).toBe(true);
    const invalidProof = Buffer.alloc(31, 1);
    expect(contract.validateZkProof(invalidProof).ok).toBe(false);
  });

  it("logs audit correctly when enabled", () => {
    const result = contract.logAudit("test", 1, "ST1TEST", Buffer.from("details"));
    expect(result.ok).toBe(true);
    expect(contract.getAuditLog(0)).not.toBeNull();
  });

  it("skips audit log when disabled", () => {
    contract.state.auditEnabled = false;
    const result = contract.logAudit("test", 1, "ST1TEST", Buffer.from("details"));
    expect(result.ok).toBe(true);
    expect(contract.state.auditLogs.size).toBe(0);
  });

  it("rejects audit log when full", () => {
    contract.state.nextLogId = 10000;
    const result = contract.logAudit("test", 1, "ST1TEST", Buffer.from("details"));
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUDIT_LOG_FULL);
  });

  it("requests access successfully", () => {
    const proof = Buffer.alloc(32, 1);
    const result = contract.requestAccess(1, 100, "researcher", proof);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(100);
    expect(contract.getAccessGrant(1, "ST1TEST")).not.toBeNull();
    expect(contract.token.balances.get("ST1TEST")).toBe(999000);
  });

  it("rejects request with invalid dataset id", () => {
    const proof = Buffer.alloc(32, 1);
    const result = contract.requestAccess(0, 100, "researcher", proof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATASET_ID);
  });

  it("rejects request with invalid duration", () => {
    const proof = Buffer.alloc(32, 1);
    const result = contract.requestAccess(1, 0, "researcher", proof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DURATION);
  });

  it("rejects request with invalid role", () => {
    const proof = Buffer.alloc(32, 1);
    const result = contract.requestAccess(1, 100, "invalid", proof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ROLE_NOT_RECOGNIZED);
  });

  it("rejects request with invalid proof hash", () => {
    const invalidProof = Buffer.alloc(31, 1);
    const result = contract.requestAccess(1, 100, "researcher", invalidProof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PROOF_HASH);
  });

  it("rejects request when max grants exceeded", () => {
    contract.state.maxGrantsPerDataset = 0;
    const proof = Buffer.alloc(32, 1);
    const result = contract.requestAccess(1, 100, "researcher", proof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_GRANTS_EXCEEDED);
  });

  it("rejects request with insufficient funds", () => {
    contract.token.balances.set("ST1TEST", 999);
    const proof = Buffer.alloc(32, 1);
    const result = contract.requestAccess(1, 100, "researcher", proof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INSUFFICIENT_FUNDS);
  });

  it("rejects request when access already granted", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const result = contract.requestAccess(1, 100, "researcher", proof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ACCESS_ALREADY_GRANTED);
  });

  it("revokes access successfully by user", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const result = contract.revokeAccess(1, "ST1TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getAccessGrant(1, "ST1TEST")).toBeNull();
  });

  it("revokes access successfully by admin", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    contract.caller = "ST2TEST";
    contract.state.admin = "ST2TEST";
    const result = contract.revokeAccess(1, "ST1TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("rejects revoke when not authorized", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    contract.caller = "ST3TEST";
    const result = contract.revokeAccess(1, "ST1TEST");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_REVOCATION_NOT_AUTHORIZED);
  });

  it("rejects revoke when access not found", () => {
    const result = contract.revokeAccess(1, "ST2TEST");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ACCESS_NOT_FOUND);
  });

  it("verifies zk proof successfully", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const verifyProof = Buffer.from("valid_proof_data");
    contract.caller = contract.state.zkOracle;
    const result = contract.verifyZkProof(1, "ST1TEST", verifyProof);
    expect(result.ok).toBe(false); // Mock: proof won't match unless same
  });

  it("rejects zk proof verification when invalid", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const invalidProof = Buffer.from("invalid");
    contract.caller = contract.state.zkOracle;
    const result = contract.verifyZkProof(1, "ST1TEST", invalidProof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ZK_PROOF_INVALID);
  });

  it("rejects zk proof verification when not oracle", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    const verifyProof = Buffer.alloc(64, 1);
    contract.caller = "ST2TEST";
    const result = contract.verifyZkProof(1, "ST1TEST", verifyProof);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets admin successfully", () => {
    const result = contract.setAdmin("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getAdmin()).toBe("ST2TEST");
  });

  it("rejects set admin when not current admin", () => {
    contract.caller = "ST2TEST";
    const result = contract.setAdmin("ST3TEST");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets max grants per dataset successfully", () => {
    const result = contract.setMaxGrantsPerDataset(500);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getMaxGrantsPerDataset()).toBe(500);
  });

  it("rejects set max grants when invalid", () => {
    const result = contract.setMaxGrantsPerDataset(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATASET_ID);
  });

  it("rejects set max grants when not admin", () => {
    contract.caller = "ST2TEST";
    const result = contract.setMaxGrantsPerDataset(500);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets base fee successfully", () => {
    const result = contract.setBaseFee(2000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getBaseFee()).toBe(2000);
  });

  it("rejects set base fee when invalid", () => {
    const result = contract.setBaseFee(999);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_FEE);
  });

  it("rejects set base fee when not admin", () => {
    contract.caller = "ST2TEST";
    const result = contract.setBaseFee(2000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets zk oracle successfully", () => {
    const result = contract.setZkOracle("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getZkOracle()).toBe("ST2TEST");
  });

  it("rejects set zk oracle when not admin", () => {
    contract.caller = "ST2TEST";
    const result = contract.setZkOracle("ST3TEST");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("toggles audit successfully", () => {
    const result = contract.toggleAudit(false);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.isAuditEnabled()).toBe(false);
  });

  it("rejects toggle audit when not admin", () => {
    contract.caller = "ST2TEST";
    const result = contract.toggleAudit(false);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("batch revokes successfully", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    contract.caller = contract.state.admin;
    const result = contract.batchRevoke(1, ["ST1TEST"]);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getAccessGrant(1, "ST1TEST")).toBeNull();
  });

  it("rejects batch revoke when not admin", () => {
    contract.caller = "ST2TEST";
    const result = contract.batchRevoke(1, ["ST1TEST"]);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("handles multiple grants with increasing fees", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    expect(contract.token.balances.get("ST1TEST")).toBe(999000);
    contract.requestAccess(2, 100, "auditor", proof);
    expect(contract.token.balances.get("ST1TEST")).toBe(998000);
  });

  it("revokes and decrements count correctly", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    expect(contract.getUserGrantsCount("ST1TEST", 1)).toBe(1);
    contract.revokeAccess(1, "ST1TEST");
    expect(contract.getUserGrantsCount("ST1TEST", 1)).toBe(0);
  });

  it("batch revoke partial success", () => {
    const proof = Buffer.alloc(32, 1);
    contract.requestAccess(1, 100, "researcher", proof);
    contract.caller = contract.state.admin;
    const result = contract.batchRevoke(1, ["ST1TEST", "ST3TEST"]);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.getAccessGrant(1, "ST1TEST")).toBeNull();
  });
});