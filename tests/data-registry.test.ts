import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, stringUtf8CV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_DATASET_NAME = 101;
const ERR_INVALID_MAX_CONTRIBUTORS = 102;
const ERR_INVALID_CONTRIB_AMOUNT = 103;
const ERR_INVALID_CYCLE_DUR = 104;
const ERR_INVALID_PENALTY_RATE = 105;
const ERR_DATASET_ALREADY_EXISTS = 106;
const ERR_DATASET_NOT_FOUND = 107;
const ERR_INVALID_DATASET_TYPE = 115;
const ERR_INVALID_ACCESS_RATE = 116;
const ERR_INVALID_GRACE_PERIOD = 117;
const ERR_INVALID_LOCATION = 118;
const ERR_INVALID_CURRENCY = 119;
const ERR_INVALID_MIN_CONTRIB = 110;
const ERR_INVALID_MAX_ACCESS = 111;
const ERR_MAX_DATASETS_EXCEEDED = 114;
const ERR_INVALID_UPDATE_PARAM = 113;
const ERR_AUTHORITY_NOT_VERIFIED = 109;
const ERR_INVALID_DESCRIPTION = 121;
const ERR_INVALID_IPFS_HASH = 122;
const ERR_INVALID_TRIAL_PHASE = 123;
const ERR_INVALID_CONDITION = 124;
const ERR_INVALID_SAMPLE_SIZE = 125;
const ERR_INVALID_START_DATE = 126;
const ERR_INVALID_END_DATE = 127;
const ERR_INVALID_PROTOCOL = 128;
const ERR_INVALID_REVIEW_THRESHOLD = 131;
const ERR_INVALID_ANONYMIZATION_LEVEL = 132;
const ERR_INVALID_DATA_FORMAT = 133;
const ERR_INVALID_LICENSE = 134;
const ERR_INVALID_KEYWORDS = 135;
const ERR_INVALID_ACCESS_FEE = 137;
const ERR_INVALID_REVENUE_SPLIT = 138;
const ERR_INVALID_EXPIRY = 139;

interface Dataset {
  name: string;
  description: string;
  ipfsHash: string;
  trialPhase: string;
  condition: string;
  sampleSize: number;
  startDate: number;
  endDate: number;
  protocol: string;
  maxContributors: number;
  contribAmount: number;
  cycleDuration: number;
  penaltyRate: number;
  accessRate: number;
  reviewThreshold: number;
  timestamp: number;
  owner: string;
  datasetType: string;
  gracePeriod: number;
  location: string;
  currency: string;
  status: boolean;
  minContrib: number;
  maxAccess: number;
  anonymizationLevel: number;
  dataFormat: string;
  license: string;
  keywords: string[];
  accessFee: number;
  revenueSplit: number;
  expiry: number;
}

interface DatasetUpdate {
  updateName: string;
  updateDescription: string;
  updateIpfsHash: string;
  updateTimestamp: number;
  updater: string;
  updateReason: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class DataRegistryMock {
  state: {
    nextDatasetId: number;
    maxDatasets: number;
    registrationFee: number;
    authorityContract: string | null;
    datasets: Map<number, Dataset>;
    datasetUpdates: Map<number, DatasetUpdate>;
    datasetsByName: Map<string, number>;
  } = {
    nextDatasetId: 0,
    maxDatasets: 10000,
    registrationFee: 500,
    authorityContract: null,
    datasets: new Map(),
    datasetUpdates: new Map(),
    datasetsByName: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  authorities: Set<string> = new Set(["ST1TEST"]);
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextDatasetId: 0,
      maxDatasets: 10000,
      registrationFee: 500,
      authorityContract: null,
      datasets: new Map(),
      datasetUpdates: new Map(),
      datasetsByName: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.authorities = new Set(["ST1TEST"]);
    this.stxTransfers = [];
  }

  isVerifiedAuthority(principal: string): Result<boolean> {
    return { ok: true, value: this.authorities.has(principal) };
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setRegistrationFee(newFee: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.registrationFee = newFee;
    return { ok: true, value: true };
  }

  registerDataset(
    name: string,
    description: string,
    ipfsHash: string,
    trialPhase: string,
    condition: string,
    sampleSize: number,
    startDate: number,
    endDate: number,
    protocol: string,
    maxContributors: number,
    contribAmount: number,
    cycleDuration: number,
    penaltyRate: number,
    accessRate: number,
    reviewThreshold: number,
    datasetType: string,
    gracePeriod: number,
    location: string,
    currency: string,
    minContrib: number,
    maxAccess: number,
    anonymizationLevel: number,
    dataFormat: string,
    license: string,
    keywords: string[],
    accessFee: number,
    revenueSplit: number,
    expiry: number
  ): Result<number> {
    if (this.state.nextDatasetId >= this.state.maxDatasets) return { ok: false, value: ERR_MAX_DATASETS_EXCEEDED };
    if (!name || name.length > 100) return { ok: false, value: ERR_INVALID_DATASET_NAME };
    if (!description || description.length > 500) return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (!ipfsHash || ipfsHash.length > 64) return { ok: false, value: ERR_INVALID_IPFS_HASH };
    if (!trialPhase || trialPhase.length > 50) return { ok: false, value: ERR_INVALID_TRIAL_PHASE };
    if (!condition || condition.length > 100) return { ok: false, value: ERR_INVALID_CONDITION };
    if (sampleSize <= 0) return { ok: false, value: ERR_INVALID_SAMPLE_SIZE };
    if (startDate <= 0) return { ok: false, value: ERR_INVALID_START_DATE };
    if (endDate <= 0) return { ok: false, value: ERR_INVALID_END_DATE };
    if (!protocol || protocol.length > 200) return { ok: false, value: ERR_INVALID_PROTOCOL };
    if (maxContributors <= 0 || maxContributors > 100) return { ok: false, value: ERR_INVALID_MAX_CONTRIBUTORS };
    if (contribAmount <= 0) return { ok: false, value: ERR_INVALID_CONTRIB_AMOUNT };
    if (cycleDuration <= 0) return { ok: false, value: ERR_INVALID_CYCLE_DUR };
    if (penaltyRate > 100) return { ok: false, value: ERR_INVALID_PENALTY_RATE };
    if (accessRate > 50) return { ok: false, value: ERR_INVALID_ACCESS_RATE };
    if (reviewThreshold <= 0 || reviewThreshold > 100) return { ok: false, value: ERR_INVALID_REVIEW_THRESHOLD };
    if (!["clinical", "observational", "interventional"].includes(datasetType)) return { ok: false, value: ERR_INVALID_DATASET_TYPE };
    if (gracePeriod > 90) return { ok: false, value: ERR_INVALID_GRACE_PERIOD };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (!["STX", "USD", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (minContrib <= 0) return { ok: false, value: ERR_INVALID_MIN_CONTRIB };
    if (maxAccess <= 0) return { ok: false, value: ERR_INVALID_MAX_ACCESS };
    if (anonymizationLevel > 5) return { ok: false, value: ERR_INVALID_ANONYMIZATION_LEVEL };
    if (!["CSV", "JSON", "XML"].includes(dataFormat)) return { ok: false, value: ERR_INVALID_DATA_FORMAT };
    if (!license || license.length > 100) return { ok: false, value: ERR_INVALID_LICENSE };
    if (keywords.length > 10) return { ok: false, value: ERR_INVALID_KEYWORDS };
    if (accessFee < 0) return { ok: false, value: ERR_INVALID_ACCESS_FEE };
    if (revenueSplit > 100) return { ok: false, value: ERR_INVALID_REVENUE_SPLIT };
    if (expiry <= this.blockHeight) return { ok: false, value: ERR_INVALID_EXPIRY };
    if (!this.isVerifiedAuthority(this.caller).value) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.state.datasetsByName.has(name)) return { ok: false, value: ERR_DATASET_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.registrationFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextDatasetId;
    const dataset: Dataset = {
      name,
      description,
      ipfsHash,
      trialPhase,
      condition,
      sampleSize,
      startDate,
      endDate,
      protocol,
      maxContributors,
      contribAmount,
      cycleDuration,
      penaltyRate,
      accessRate,
      reviewThreshold,
      timestamp: this.blockHeight,
      owner: this.caller,
      datasetType,
      gracePeriod,
      location,
      currency,
      status: true,
      minContrib,
      maxAccess,
      anonymizationLevel,
      dataFormat,
      license,
      keywords,
      accessFee,
      revenueSplit,
      expiry,
    };
    this.state.datasets.set(id, dataset);
    this.state.datasetsByName.set(name, id);
    this.state.nextDatasetId++;
    return { ok: true, value: id };
  }

  getDataset(id: number): Dataset | null {
    return this.state.datasets.get(id) || null;
  }

  updateDataset(id: number, updateName: string, updateDescription: string, updateIpfsHash: string, updateReason: string): Result<boolean> {
    const dataset = this.state.datasets.get(id);
    if (!dataset) return { ok: false, value: false };
    if (dataset.owner !== this.caller) return { ok: false, value: false };
    if (!updateName || updateName.length > 100) return { ok: false, value: false };
    if (!updateDescription || updateDescription.length > 500) return { ok: false, value: false };
    if (!updateIpfsHash || updateIpfsHash.length > 64) return { ok: false, value: false };
    if (this.state.datasetsByName.has(updateName) && this.state.datasetsByName.get(updateName) !== id) {
      return { ok: false, value: false };
    }

    const updated: Dataset = {
      ...dataset,
      name: updateName,
      description: updateDescription,
      ipfsHash: updateIpfsHash,
      timestamp: this.blockHeight,
    };
    this.state.datasets.set(id, updated);
    this.state.datasetsByName.delete(dataset.name);
    this.state.datasetsByName.set(updateName, id);
    this.state.datasetUpdates.set(id, {
      updateName,
      updateDescription,
      updateIpfsHash,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
      updateReason,
    });
    return { ok: true, value: true };
  }

  getDatasetCount(): Result<number> {
    return { ok: true, value: this.state.nextDatasetId };
  }

  checkDatasetExistence(name: string): Result<boolean> {
    return { ok: true, value: this.state.datasetsByName.has(name) };
  }

  verifyDataset(id: number): Result<boolean> {
    const dataset = this.state.datasets.get(id);
    if (!dataset) return { ok: false, value: false };
    if (dataset.owner !== this.caller) return { ok: false, value: false };
    const updated = { ...dataset, status: true };
    this.state.datasets.set(id, updated);
    return { ok: true, value: true };
  }
}

describe("DataRegistry", () => {
  let contract: DataRegistryMock;

  beforeEach(() => {
    contract = new DataRegistryMock();
    contract.reset();
  });

  it("registers a dataset successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerDataset(
      "Dataset1",
      "Description1",
      "QmHash1",
      "Phase1",
      "Condition1",
      100,
      123456,
      654321,
      "Protocol1",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Location1",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "License1",
      ["kw1", "kw2"],
      200,
      70,
      999999
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const dataset = contract.getDataset(0);
    expect(dataset?.name).toBe("Dataset1");
    expect(dataset?.description).toBe("Description1");
    expect(dataset?.ipfsHash).toBe("QmHash1");
    expect(dataset?.trialPhase).toBe("Phase1");
    expect(dataset?.condition).toBe("Condition1");
    expect(dataset?.sampleSize).toBe(100);
    expect(dataset?.startDate).toBe(123456);
    expect(dataset?.endDate).toBe(654321);
    expect(dataset?.protocol).toBe("Protocol1");
    expect(dataset?.maxContributors).toBe(10);
    expect(dataset?.contribAmount).toBe(100);
    expect(dataset?.cycleDuration).toBe(30);
    expect(dataset?.penaltyRate).toBe(5);
    expect(dataset?.accessRate).toBe(10);
    expect(dataset?.reviewThreshold).toBe(50);
    expect(dataset?.datasetType).toBe("clinical");
    expect(dataset?.gracePeriod).toBe(7);
    expect(dataset?.location).toBe("Location1");
    expect(dataset?.currency).toBe("STX");
    expect(dataset?.minContrib).toBe(50);
    expect(dataset?.maxAccess).toBe(1000);
    expect(dataset?.anonymizationLevel).toBe(3);
    expect(dataset?.dataFormat).toBe("CSV");
    expect(dataset?.license).toBe("License1");
    expect(dataset?.keywords).toEqual(["kw1", "kw2"]);
    expect(dataset?.accessFee).toBe(200);
    expect(dataset?.revenueSplit).toBe(70);
    expect(dataset?.expiry).toBe(999999);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate dataset names", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerDataset(
      "Dataset1",
      "Description1",
      "QmHash1",
      "Phase1",
      "Condition1",
      100,
      123456,
      654321,
      "Protocol1",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Location1",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "License1",
      ["kw1"],
      200,
      70,
      999999
    );
    const result = contract.registerDataset(
      "Dataset1",
      "Description2",
      "QmHash2",
      "Phase2",
      "Condition2",
      200,
      123457,
      654322,
      "Protocol2",
      20,
      200,
      60,
      10,
      15,
      60,
      "observational",
      14,
      "Location2",
      "USD",
      100,
      2000,
      4,
      "JSON",
      "License2",
      ["kw3"],
      300,
      80,
      999999
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_DATASET_ALREADY_EXISTS);
  });

  it("rejects non-authorized caller", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.caller = "ST2FAKE";
    contract.authorities = new Set();
    const result = contract.registerDataset(
      "Dataset2",
      "Description",
      "QmHash",
      "Phase",
      "Condition",
      100,
      123456,
      654321,
      "Protocol",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Location",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "License",
      ["kw"],
      200,
      70,
      999999
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects registration without authority contract", () => {
    const result = contract.registerDataset(
      "NoAuth",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid max contributors", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerDataset(
      "InvalidContrib",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      101,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_MAX_CONTRIBUTORS);
  });

  it("rejects invalid dataset type", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerDataset(
      "InvalidType",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "invalid",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATASET_TYPE);
  });

  it("updates a dataset successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerDataset(
      "OldDataset",
      "OldDesc",
      "OldHash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    const result = contract.updateDataset(0, "NewDataset", "NewDesc", "NewHash", "Reason");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const dataset = contract.getDataset(0);
    expect(dataset?.name).toBe("NewDataset");
    expect(dataset?.description).toBe("NewDesc");
    expect(dataset?.ipfsHash).toBe("NewHash");
    const update = contract.state.datasetUpdates.get(0);
    expect(update?.updateName).toBe("NewDataset");
    expect(update?.updateDescription).toBe("NewDesc");
    expect(update?.updateIpfsHash).toBe("NewHash");
    expect(update?.updater).toBe("ST1TEST");
    expect(update?.updateReason).toBe("Reason");
  });

  it("rejects update for non-existent dataset", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.updateDataset(99, "New", "NewDesc", "NewHash", "Reason");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects update by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerDataset(
      "TestDataset",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    contract.caller = "ST3FAKE";
    const result = contract.updateDataset(0, "New", "NewDesc", "NewHash", "Reason");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("sets registration fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setRegistrationFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.registrationFee).toBe(1000);
    contract.registerDataset(
      "Test",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects registration fee change without authority", () => {
    const result = contract.setRegistrationFee(1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("returns correct dataset count", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerDataset(
      "Dataset1",
      "Desc1",
      "Hash1",
      "Phase1",
      "Cond1",
      100,
      123,
      456,
      "Prot1",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc1",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic1",
      [],
      0,
      0,
      999
    );
    contract.registerDataset(
      "Dataset2",
      "Desc2",
      "Hash2",
      "Phase2",
      "Cond2",
      200,
      124,
      457,
      "Prot2",
      15,
      200,
      60,
      10,
      15,
      60,
      "observational",
      14,
      "Loc2",
      "USD",
      100,
      2000,
      4,
      "JSON",
      "Lic2",
      [],
      0,
      0,
      999
    );
    const result = contract.getDatasetCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks dataset existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerDataset(
      "TestDataset",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    const result = contract.checkDatasetExistence("TestDataset");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkDatasetExistence("NonExistent");
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("parses dataset name with Clarity", () => {
    const cv = stringUtf8CV("TestDataset");
    expect(cv.value).toBe("TestDataset");
  });

  it("rejects dataset registration with empty name", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerDataset(
      "",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATASET_NAME);
  });

  it("rejects dataset registration with max datasets exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxDatasets = 1;
    contract.registerDataset(
      "Dataset1",
      "Desc1",
      "Hash1",
      "Phase1",
      "Cond1",
      100,
      123,
      456,
      "Prot1",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc1",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic1",
      [],
      0,
      0,
      999
    );
    const result = contract.registerDataset(
      "Dataset2",
      "Desc2",
      "Hash2",
      "Phase2",
      "Cond2",
      200,
      124,
      457,
      "Prot2",
      15,
      200,
      60,
      10,
      15,
      60,
      "observational",
      14,
      "Loc2",
      "USD",
      100,
      2000,
      4,
      "JSON",
      "Lic2",
      [],
      0,
      0,
      999
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_DATASETS_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("verifies a dataset successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerDataset(
      "Dataset",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    const result = contract.verifyDataset(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const dataset = contract.getDataset(0);
    expect(dataset?.status).toBe(true);
  });

  it("rejects verify for non-existent dataset", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.verifyDataset(99);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects verify by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerDataset(
      "Dataset",
      "Desc",
      "Hash",
      "Phase",
      "Cond",
      100,
      123,
      456,
      "Prot",
      10,
      100,
      30,
      5,
      10,
      50,
      "clinical",
      7,
      "Loc",
      "STX",
      50,
      1000,
      3,
      "CSV",
      "Lic",
      [],
      0,
      0,
      999
    );
    contract.caller = "ST3FAKE";
    const result = contract.verifyDataset(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("parses ipfs hash with Clarity", () => {
    const cv = stringAsciiCV("QmHashExample");
    expect(cv.value).toBe("QmHashExample");
  });

  it("parses sample size with Clarity", () => {
    const cv = uintCV(100);
    expect(cv.value).toEqual(BigInt(100));
  });
});