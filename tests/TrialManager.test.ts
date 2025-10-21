import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, principalCV, listCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_REWARD_AMOUNT = 101;
const ERR_INVALID_MILESTONE_COUNT = 102;
const ERR_INVALID_DURATION = 103;
const ERR_TRIAL_ALREADY_EXISTS = 104;
const ERR_TRIAL_NOT_FOUND = 105;
const ERR_INVALID_TIMESTAMP = 106;
const ERR_PATIENT_NOT_REGISTERED = 107;
const ERR_MAX_TRIALS_EXCEEDED = 108;
const ERR_INVALID_UPDATE_PARAM = 109;
const ERR_INVALID_ESCROW = 110;
const ERR_ALREADY_ENROLLED = 111;

interface Trial {
  title: string;
  rewardAmount: number;
  milestones: number[];
  duration: number;
  creator: string;
  timestamp: number;
  active: boolean;
  patientCount: number;
}

interface TrialUpdate {
  updateTitle: string;
  updateRewardAmount: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class TrialManagerMock {
  state: {
    nextTrialId: number;
    maxTrials: number;
    creationFee: number;
    escrowContract: string | null;
    trials: Map<number, Trial>;
    trialPatients: Map<string, { enrolled: boolean }>;
    trialUpdates: Map<number, TrialUpdate>;
  } = {
    nextTrialId: 0,
    maxTrials: 1000,
    creationFee: 1000,
    escrowContract: null,
    trials: new Map(),
    trialPatients: new Map(),
    trialUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];
  patientRegistry: Set<string> = new Set(["ST2PATIENT"]);

  reset() {
    this.state = {
      nextTrialId: 0,
      maxTrials: 1000,
      creationFee: 1000,
      escrowContract: null,
      trials: new Map(),
      trialPatients: new Map(),
      trialUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
    this.patientRegistry = new Set(["ST2PATIENT"]);
  }

  setEscrowContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (this.state.escrowContract !== null) return { ok: false, value: false };
    this.state.escrowContract = contractPrincipal;
    return { ok: true, value: true };
  }

  createTrial(title: string, rewardAmount: number, milestones: number[], duration: number): Result<number> {
    if (this.state.nextTrialId >= this.state.maxTrials) return { ok: false, value: ERR_MAX_TRIALS_EXCEEDED };
    if (!title || title.length > 100) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (rewardAmount <= 0) return { ok: false, value: ERR_INVALID_REWARD_AMOUNT };
    if (milestones.length <= 0) return { ok: false, value: ERR_INVALID_MILESTONE_COUNT };
    if (duration <= 0) return { ok: false, value: ERR_INVALID_DURATION };
    if (!this.state.escrowContract) return { ok: false, value: ERR_INVALID_ESCROW };

    this.stxTransfers.push({ amount: this.state.creationFee, from: this.caller, to: this.state.escrowContract });
    const id = this.state.nextTrialId;
    this.state.trials.set(id, {
      title,
      rewardAmount,
      milestones,
      duration,
      creator: this.caller,
      timestamp: this.blockHeight,
      active: true,
      patientCount: 0,
    });
    this.state.nextTrialId++;
    return { ok: true, value: id };
  }

  enrollPatient(trialId: number, patient: string): Result<boolean | number> {
    const trial = this.state.trials.get(trialId);
    if (!trial) return { ok: false, value: false };
    if (!trial.active) return { ok: false, value: false };
    if (!this.patientRegistry.has(patient)) return { ok: false, value: ERR_PATIENT_NOT_REGISTERED };
    const key = `${trialId}-${patient}`;
    if (this.state.trialPatients.get(key)?.enrolled) return { ok: false, value: ERR_ALREADY_ENROLLED };
    this.state.trialPatients.set(key, { enrolled: true });
    this.state.trials.set(trialId, { ...trial, patientCount: trial.patientCount + 1 });
    return { ok: true, value: true };
  }

  updateTrial(trialId: number, updateTitle: string, updateRewardAmount: number): Result<boolean | number> {
    const trial = this.state.trials.get(trialId);
    if (!trial) return { ok: false, value: ERR_TRIAL_NOT_FOUND };
    if (trial.creator !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!updateTitle || updateTitle.length > 100) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (updateRewardAmount <= 0) return { ok: false, value: ERR_INVALID_REWARD_AMOUNT };
    this.state.trials.set(trialId, {
      ...trial,
      title: updateTitle,
      rewardAmount: updateRewardAmount,
      timestamp: this.blockHeight,
    });
    this.state.trialUpdates.set(trialId, {
      updateTitle,
      updateRewardAmount,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getTrial(trialId: number): Trial | null {
    return this.state.trials.get(trialId) || null;
  }

  getTrialCount(): Result<number> {
    return { ok: true, value: this.state.nextTrialId };
  }
}

describe("TrialManager", () => {
  let contract: TrialManagerMock;

  beforeEach(() => {
    contract = new TrialManagerMock();
    contract.reset();
  });

  it("creates a trial successfully", () => {
    contract.setEscrowContract("ST2TEST");
    const result = contract.createTrial("TestTrial", 1000, [10, 20, 30], 30);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const trial = contract.getTrial(0);
    expect(trial?.title).toBe("TestTrial");
    expect(trial?.rewardAmount).toBe(1000);
    expect(trial?.milestones).toEqual([10, 20, 30]);
    expect(trial?.duration).toBe(30);
    expect(trial?.creator).toBe("ST1TEST");
    expect(trial?.active).toBe(true);
    expect(trial?.patientCount).toBe(0);
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects invalid reward amount", () => {
    contract.setEscrowContract("ST2TEST");
    const result = contract.createTrial("InvalidTrial", 0, [10], 30);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_REWARD_AMOUNT);
  });

  it("rejects invalid milestone count", () => {
    contract.setEscrowContract("ST2TEST");
    const result = contract.createTrial("InvalidTrial", 1000, [], 30);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_MILESTONE_COUNT);
  });

  it("rejects invalid duration", () => {
    contract.setEscrowContract("ST2TEST");
    const result = contract.createTrial("InvalidTrial", 1000, [10], 0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DURATION);
  });

  it("rejects trial creation without escrow contract", () => {
    const result = contract.createTrial("NoEscrow", 1000, [10], 30);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ESCROW);
  });

  it("enrolls patient successfully", () => {
    contract.setEscrowContract("ST2TEST");
    contract.createTrial("TestTrial", 1000, [10], 30);
    const result = contract.enrollPatient(0, "ST2PATIENT");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const trial = contract.getTrial(0);
    expect(trial?.patientCount).toBe(1);
    expect(contract.state.trialPatients.get("0-ST2PATIENT")?.enrolled).toBe(true);
  });

  it("rejects patient enrollment for non-existent trial", () => {
    contract.setEscrowContract("ST2TEST");
    const result = contract.enrollPatient(99, "ST2PATIENT");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects non-registered patient", () => {
    contract.setEscrowContract("ST2TEST");
    contract.createTrial("TestTrial", 1000, [10], 30);
    const result = contract.enrollPatient(0, "ST3FAKE");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PATIENT_NOT_REGISTERED);
  });

  it("rejects already enrolled patient", () => {
    contract.setEscrowContract("ST2TEST");
    contract.createTrial("TestTrial", 1000, [10], 30);
    contract.enrollPatient(0, "ST2PATIENT");
    const result = contract.enrollPatient(0, "ST2PATIENT");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_ENROLLED);
  });

  it("updates trial successfully", () => {
    contract.setEscrowContract("ST2TEST");
    contract.createTrial("OldTrial", 1000, [10], 30);
    const result = contract.updateTrial(0, "NewTrial", 2000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const trial = contract.getTrial(0);
    expect(trial?.title).toBe("NewTrial");
    expect(trial?.rewardAmount).toBe(2000);
    const update = contract.state.trialUpdates.get(0);
    expect(update?.updateTitle).toBe("NewTrial");
    expect(update?.updateRewardAmount).toBe(2000);
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update by non-creator", () => {
    contract.setEscrowContract("ST2TEST");
    contract.createTrial("TestTrial", 1000, [10], 30);
    contract.caller = "ST3FAKE";
    const result = contract.updateTrial(0, "NewTrial", 2000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects update for non-existent trial", () => {
    contract.setEscrowContract("ST2TEST");
    const result = contract.updateTrial(99, "NewTrial", 2000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_TRIAL_NOT_FOUND);
  });

  it("returns correct trial count", () => {
    contract.setEscrowContract("ST2TEST");
    contract.createTrial("Trial1", 1000, [10], 30);
    contract.createTrial("Trial2", 2000, [20], 60);
    const result = contract.getTrialCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("parses trial parameters with Clarity types", () => {
    const title = stringUtf8CV("TestTrial");
    const reward = uintCV(1000);
    const milestones = listCV([uintCV(10), uintCV(20)]);
    expect(title.value).toBe("TestTrial");
    expect(reward.value).toEqual(BigInt(1000));
    expect(milestones.value.map((v: any) => Number(v.value))).toEqual([10, 20]);
  });
});