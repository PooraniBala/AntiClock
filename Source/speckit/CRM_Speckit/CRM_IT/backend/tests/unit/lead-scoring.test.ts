import { validateStageTransition } from '../../src/modules/leads/lead.service';
import { QualificationStage } from '../../src/modules/leads/lead.types';

describe('Stage transition validation', () => {
  it('allows NEW → MQL', () => {
    expect(() => validateStageTransition(QualificationStage.NEW, QualificationStage.MQL)).not.toThrow();
  });

  it('allows MQL → SQL', () => {
    expect(() => validateStageTransition(QualificationStage.MQL, QualificationStage.SQL)).not.toThrow();
  });

  it('allows SQL → UNQUALIFIED', () => {
    expect(() => validateStageTransition(QualificationStage.SQL, QualificationStage.UNQUALIFIED)).not.toThrow();
  });

  it('blocks CONVERTED → any stage', () => {
    expect(() => validateStageTransition(QualificationStage.CONVERTED, QualificationStage.NEW))
      .toThrow();
  });

  it('blocks NEW → CONVERTED (must go through SQL first)', () => {
    expect(() => validateStageTransition(QualificationStage.NEW, QualificationStage.CONVERTED))
      .toThrow();
  });

  it('blocks NEW → SQL (must qualify as MQL first)', () => {
    expect(() => validateStageTransition(QualificationStage.NEW, QualificationStage.SQL))
      .toThrow();
  });
});
