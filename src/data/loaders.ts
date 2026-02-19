// ============================================================
// DATA LOADERS — Static Vite imports of all 15 JSON data files
// All paths relative to the data/mock directory
// ============================================================

import projectsRaw from '../../data/mock/projects.json'
import programmesRaw from '../../data/mock/programmes.json'
import strategicObjectivesRaw from '../../data/mock/strategic-objectives.json'
import forecastsRaw from '../../data/mock/forecasts.json'
import milestonesRaw from '../../data/mock/milestones.json'
import risksRaw from '../../data/mock/risks.json'
import suppliersRaw from '../../data/mock/suppliers.json'
import financialsRaw from '../../data/mock/financials.json'
import benefitsRaw from '../../data/mock/benefits.json'
import hrPersonsRaw from '../../data/mock/hr-persons.json'
import assuranceCoverageRaw from '../../data/mock/assurance-coverage.json'
import assuranceFindingsRaw from '../../data/mock/assurance-findings.json'
import reconcilerRaw from '../../data/mock/reconciler.json'
import temporalSnapshotsRaw from '../../data/mock/temporal-snapshots.json'
import businessCasesRaw from '../../data/mock/business-cases.json'

import type {
  Project,
  Programme,
  StrategicObjective,
  ForecastsFile,
  Milestone,
  Risk,
  Supplier,
  Financial,
  Benefit,
  HrPersonsFile,
  AssuranceCoverageFile,
  AssuranceFinding,
  Reconciler,
  TemporalSnapshot,
  BusinessCase,
} from './types'

export const projects = projectsRaw as Project[]
export const programmes = programmesRaw as Programme[]
export const strategicObjectives = strategicObjectivesRaw as StrategicObjective[]
export const forecasts = forecastsRaw as unknown as ForecastsFile
export const milestones = milestonesRaw as Milestone[]
export const risks = risksRaw as Risk[]
export const suppliers = suppliersRaw as Supplier[]
export const financials = financialsRaw as Financial[]
export const benefits = benefitsRaw as unknown as Benefit[]
export const hrPersonsFile = hrPersonsRaw as unknown as HrPersonsFile
export const assuranceCoverageFile = assuranceCoverageRaw as unknown as AssuranceCoverageFile
export const assuranceFindings = assuranceFindingsRaw as unknown as AssuranceFinding[]
export const reconciler = reconcilerRaw as unknown as Reconciler[]
export const temporalSnapshots = temporalSnapshotsRaw as unknown as TemporalSnapshot
export const businessCases = businessCasesRaw as BusinessCase[]
