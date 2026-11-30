import { describe, expect, it } from 'vitest';
import { buildPracticeTaskPackage } from '../src/services/practiceTaskPackageService.js';

function fixture({ vector = false, enabled = true } = {}) {
  const output = vector
    ? { id: 'out', name: 'value', dataType: 'vector', vectorLength: 2, vectorElementNames: ['俯仰', '偏航'] }
    : { id: 'out', name: 'value', elementNames: ['输出'] };
  const input = vector
    ? { id: 'in', name: 'value', dataType: 'vector', vectorLength: 2, vectorElementNames: ['俯仰输入', '偏航输入'] }
    : { id: 'in', name: 'value', elementNames: ['输入'] };
  const source = vector ? [10, 20] : 10;
  const target = vector ? [5, 10] : 5;
  return {
    meta: { timeUnit: 'ms' },
    dMatrix: { points: [{ pointId: 'tp', shortName: 'V1', pointType: 'virtual', edgeId: 'wire' }], rows: [] },
    executableModel: {
      schemaVersion: 1, simulationConfig: { duration: 0.003, stepSize: 0.001 },
      nodes: [{ id: 'A', type: 'signal_source', outputs: [output] }, { id: 'B', type: 'simulation_block', inputs: [input] }],
      edges: [{ id: 'wire', sourceNodeId: 'A', targetNodeId: 'B', sourcePortIndex: 0, targetPortIndex: 0 }],
      faultInstances: [{ faultId: 'f-wire', targetId: 'wire', enabled }], measurementPoints: []
    },
    componentOutputs: { steps: [0, 0.001, 0.002].map((time) => ({
      time, actual: { A: { value: source } }, edgeValues: { wire: { source, target } }
    })) },
    renderData: { devices: [{ id: 'A', type: 'signal_source' }, { id: 'B', type: 'simulation_block' }],
      connections: [{ id: 'wire', sourceDeviceId: 'A', sourcePort: 'out', targetDeviceId: 'B', targetPort: 'in' }] }
  };
}

describe('wire-fault measurement records', () => {
  it('keeps a faulty measurement in one record with independent nested samples and time units', () => {
    const records = buildPracticeTaskPackage(fixture()).publicData.initialSimulationResult.virtualMeasurements;
    expect(records).toHaveLength(1);
    expect(records[0]).toEqual({
      hasWireFault: true, pointCode: 'V1', pointId: 'tp', pointName: '', channel: 'wire',
      source: { sourceDeviceId: 'A', sourcePort: 'out', sourceElementName: '输出',
        samples: [{ time: 0, actual: 10, constantRangeBoundary: 'start' }, { time: 2, actual: 10, constantRangeBoundary: 'end' }] },
      target: { targetDeviceId: 'B', targetPort: 'in', targetElementName: '输入',
        samples: [{ time: 0, actual: 5, constantRangeBoundary: 'start' }, { time: 2, actual: 5, constantRangeBoundary: 'end' }] }
    });
  });

  it('exports selected vector elements with both endpoints inside each measurement', () => {
    const data = fixture({ vector: true });
    data.dMatrix.points[0].vectorIndex = 0;
    data.dMatrix.points.push({ ...data.dMatrix.points[0], pointId: 'tp-yaw', shortName: 'V2', vectorIndex: 1 });
    const result = buildPracticeTaskPackage(data);
    const records = result.publicData.initialSimulationResult.virtualMeasurements;
    expect(records.map(({ pointCode, source, target }) => [pointCode,
      source.sourceElementName, source.samples[0].actual, target.targetElementName, target.samples[0].actual])).toEqual([
      ['V1', '俯仰', 10, '俯仰输入', 5], ['V2', '偏航', 20, '偏航输入', 10]
    ]);
    expect(result.publicData.renderData.devices[1].measurementPorts.inputs).toEqual([{ portId: 'in', elementNames: ['俯仰输入', '偏航输入'] }]);
  });

  it('keeps an explicitly selected vector element restricted to that element', () => {
    const data = fixture({ vector: true });
    data.dMatrix.points[0].vectorIndex = 1;
    const records = buildPracticeTaskPackage(data).publicData.initialSimulationResult.virtualMeasurements;
    expect(records).toHaveLength(1);
    expect(records[0].vectorIndex).toBe(1);
    expect([records[0].source.samples[0].actual, records[0].target.samples[0].actual]).toEqual([20, 10]);
  });

  it('preserves the default first vector element without duplicating the point', () => {
    const records = buildPracticeTaskPackage(fixture({ vector: true })).publicData.initialSimulationResult.virtualMeasurements;
    expect(records).toHaveLength(1);
    expect(records[0].vectorIndex).toBe(0);
    expect(records[0].source.samples[0].actual).toBe(10);
    expect(records[0].target.samples[0].actual).toBe(5);
  });

  it('keeps the legacy record when the wire fault is disabled, even if an upstream fault exists', () => {
    const data = fixture({ enabled: false });
    data.executableModel.faultInstances.push({ faultId: 'upstream', targetId: 'A', enabled: true });
    const records = buildPracticeTaskPackage(data).publicData.initialSimulationResult.virtualMeasurements;
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ hasWireFault: false, sourceDeviceId: 'A', targetDeviceId: 'B' });
    expect(records[0]).not.toHaveProperty('source');
    expect(records[0]).not.toHaveProperty('target');
    expect(records[0].samples[0].actual).toBe(10);
  });

  it('uses public subsystem endpoints and identifies faults on grouped backing edges', () => {
    const data = fixture();
    data.renderData = { devices: [{ id: 'public-A' }, { id: 'public-B' }], connections: [{ sourceDeviceId: 'public-A', sourcePort: 'OUT', targetDeviceId: 'public-B', targetPort: 'IN' }] };
    data.connectionBindings = [{ ...data.renderData.connections[0], backingEdgeIds: ['wire', 'other-wire'] }];
    data.executableModel.faultInstances[0].targetId = 'other-wire';
    delete data.componentOutputs.steps[0].edgeValues;
    const records = buildPracticeTaskPackage(data).publicData.initialSimulationResult.virtualMeasurements;
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ hasWireFault: true,
      source: { sourceDeviceId: 'public-A', sourcePort: 'OUT' }, target: { targetDeviceId: 'public-B', targetPort: 'IN' } });
    expect(records[0].target.samples[0].actual).toBe(10);
  });

  it('preserves the nested format for physical measurements too', () => {
    const data = fixture();
    data.dMatrix.points[0].pointType = 'physical';
    const result = buildPracticeTaskPackage(data).publicData.initialSimulationResult;
    expect(result.virtualMeasurements).toHaveLength(0);
    expect(result.physicalMeasurements).toHaveLength(1);
    expect(result.physicalMeasurements[0].source.samples[0].actual).toBe(10);
    expect(result.physicalMeasurements[0].target.samples[0].actual).toBe(5);
  });

  it('requires new simulation traces instead of copying the source into a faulty input', () => {
    const data = fixture();
    data.componentOutputs.steps.forEach((step) => { delete step.edgeValues; });
    expect(() => buildPracticeTaskPackage(data)).toThrow('重新运行仿真');
  });
});
