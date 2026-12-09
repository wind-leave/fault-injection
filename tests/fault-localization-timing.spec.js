import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import FaultLocalizationPage from '../src/components/FaultLocalizationPage.vue';
import * as faultLocalization from '../src/services/dMatrixFaultLocalization.js';

let wrapper;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

async function openPage() {
  wrapper = mount(FaultLocalizationPage);
  window.dispatchEvent(new CustomEvent('gz:open-fault-localization', { detail: { model: {
    points: [{ pointId: 'M1', name: '测点一' }],
    rows: [{ faultId: 'fault-a', faultName: '故障 A', cells: [{ pointId: 'M1', detectable: true }] }]
  } } }));
  await nextTick();
}

function parseRecord(message) {
  expect(message).toMatch(/^\[fault-localization\] /);
  return JSON.parse(message.slice('[fault-localization] '.length));
}

describe('fault localization timing logs', () => {
  it('pairs start, result and DOM completion timestamps under one diagnosis ID', async () => {
    const records = [];
    vi.spyOn(console, 'info').mockImplementation((message) => {
      const record = parseRecord(message);
      if (record.event === 'diagnosis-start' && records.length === 0) {
        expect(document.querySelector('[data-fault-localization-candidate]')).toBeNull();
      }
      if (record.event === 'diagnosis-rendered') {
        expect(document.querySelector('[data-fault-localization-candidate="fault-a"]')).not.toBeNull();
      }
      records.push(record);
    });
    await openPage();
    document.querySelector('[data-fault-localization-state="M1"][value="abnormal"]').click();
    await nextTick();
    document.querySelector('[data-run-fault-localization]').click();
    expect(records.map((record) => record.event)).toEqual(['diagnosis-start', 'diagnosis-result']);
    await nextTick();
    expect(records.map((record) => record.event)).toEqual(['diagnosis-start', 'diagnosis-result', 'diagnosis-rendered']);
    expect(new Set(records.map((record) => record.diagnosisId)).size).toBe(1);
    for (const record of records) {
      expect(Date.parse(record.timestamp)).toBe(record.timestampMs);
      expect(record.execution).toBe('frontend');
    }
    expect(records[1].candidateCount).toBe(1);
    expect(records[1].calculationDurationMs).toBeGreaterThanOrEqual(0);
    expect(Date.parse(records[1].calculationStartedAt)).toBe(Math.floor(records[1].calculationStartedAtMs));
    expect(Date.parse(records[1].calculationEndedAt)).toBe(Math.floor(records[1].calculationEndedAtMs));
    expect(records[2].calculationStartedAt).toBe(records[1].calculationStartedAt);
    expect(records[2].calculationEndedAt).toBe(records[1].calculationEndedAt);
    expect(records[1].totalDurationMs).toBeGreaterThanOrEqual(records[1].calculationDurationMs);
    expect(records[2].totalDurationMs).toBeGreaterThanOrEqual(records[1].totalDurationMs);
    document.querySelector('[data-run-fault-localization]').click();
    await nextTick();
    expect(records[3].diagnosisId).not.toBe(records[0].diagnosisId);
    expect(records[5].event).toBe('diagnosis-rendered');
  });

  it('uses the samples immediately around the algorithm for its start, end and duration', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    const calculate = faultLocalization.diagnoseDMatrixFaultCombinations;
    let clock = 100.25;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.spyOn(faultLocalization, 'diagnoseDMatrixFaultCombinations').mockImplementation((...args) => {
      expect(clock).toBe(100.25);
      const result = calculate(...args);
      clock = 160.75;
      return result;
    });
    await openPage();
    document.querySelector('[data-fault-localization-state="M1"][value="abnormal"]').click();
    await nextTick();
    document.querySelector('[data-run-fault-localization]').click();
    await nextTick();
    const resultLog = log.mock.calls.map(([message]) => parseRecord(message))
      .find((record) => record.event === 'diagnosis-result');
    expect(resultLog.calculationStartedAtMs).toBe(performance.timeOrigin + 100.25);
    expect(resultLog.calculationEndedAtMs).toBe(performance.timeOrigin + 160.75);
    expect(resultLog.calculationDurationMs).toBe(60.5);
    expect(document.querySelector('[data-fault-localization-diagnosis-duration]').textContent).toBe('诊断用时：60.50 ms');
  });

  it('does not report a displayed result when the result is reset before rendering', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    await openPage();
    document.querySelector('[data-run-fault-localization]').click();
    expect(log).not.toHaveBeenCalled();
    document.querySelector('[data-fault-localization-state="M1"][value="normal"]').click();
    await nextTick();
    document.querySelector('[data-run-fault-localization]').click();
    document.querySelector('[data-reset-fault-localization]').click();
    await nextTick();
    expect(log.mock.calls.map(([message]) => parseRecord(message).event)).toEqual(['diagnosis-start', 'diagnosis-result']);
    expect(document.querySelector('[data-fault-localization-diagnosis-duration]')).toBeNull();
  });
});
