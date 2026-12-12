export type MenuKey =
  | 'giao-viec'
  | 'lich-phan-bo'
  | 'may'
  | 'khuon'
  | 'chi-tiet'
  | 'cong-doan'
  | 'nhom-gia-cong'
  | 'kho';

export interface ProcessStage {
  id: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
}

export interface MaterialItem {
  id: string;
  materialCode: string;
  materialName: string;
}

export interface ProductionOrder {
  id: string;
  orderCode: string;
  orderName: string;
  customerName: string;
  dueDate: string;
}

export interface Machine {
  id: string;
  machineCode: string;
  machineName: string;
  assetCode: string;
  machineType: string;
  processStageId: string;
  tonnage: number; // Tấn
  manufacturer: string;
  location: string;
  status: 'Sẵn sàng' | 'Đang vận hành' | 'Bảo trì';
}

export interface Mold {
  id: string;
  moldCode: string;
  moldName: string;
  moldType: string;
  cavityCount: number;
  tonnageRequired: number;
  setupMinutes: number;
  teardownMinutes: number;
  cycleTimeSec: number;
  storageLocation: string;
  status: 'Sẵn sàng' | 'Đang sử dụng' | 'Bảo trì';
  moldImage: string;
}

export interface PartProcessStep {
  id: string;
  stepNo: number; // 1, 2, 3...
  stepName: string;
}

export interface PartProcessGroup {
  id: string;
  processStageId: string;
  processStageName: string;
  steps: PartProcessStep[];
}

export interface BomItem {
  childPartId: string;
  quantityPerSet: number;
}

export type AssignmentStatus = 'Chưa giao việc' | 'Đang giao một phần' | 'Đã giao việc';

export interface ProductionPart {
  id: string;
  partCode: string;
  partName: string;
  revisionNo: string;
  issueNo: string;
  unitWeightKg: number;
  materialId: string;
  materialCode: string;
  materialName: string;
  partLength: number;
  partWidth: number;
  partThickness: number;
  outerDiameter: number;
  interDiameter: number;
  sectionSpec: string;
  partImage: string;
  url: string;
  primaryProcessStageId: string;
  processes: PartProcessGroup[];
  bomItems: BomItem[];
  orderQuantity: number; // Số lượng/đơn hàng
  assignmentStatus: AssignmentStatus;
}

/**
 * 0 = Một bước gia công (1 lòng)
 * 1 = Hai lòng (2 bước gia công đồng thời)
 * 2 = Nhiều lòng (>=2 bước gia công đồng thời)
 */
export type OperationGroupType = 0 | 1 | 2;

export interface MoldOperationGroup {
  id: string;
  name: string;
  moldId: string;
  groupType: OperationGroupType;
  cycleTimeSec: number;
  isActive: boolean;
  note: string;
  processStepIds: string[];
  /** Sản lượng đầu ra mỗi chu kỳ theo từng stepId (nếu khác 1) */
  cavityOutputs?: Record<string, number>;
}

export type TaskExecutionStatus =
  | 'Chờ phân bổ'
  | 'Chưa thực hiện'
  | 'Đang thực hiện'
  | 'Đã hoàn thành';

export interface MergedSourcePlan {
  id: string;
  planCode: string;
  partId: string;
  partCode: string;
  partName: string;
  stepId: string;
  stepName: string;
  moldId?: string | null;
  moldCode?: string;
  quantity: number;
  machiningMinutes: number;
}

export interface CavityDetailItem {
  partId: string;
  partCode: string;
  partName: string;
  stepId: string;
  stepName: string;
  outputPerCycle: number;
  requiredQty: number;
  projectedQty: number;
  excessQty: number;
}

export interface ScheduleTask {
  id: string;
  planCode: string;
  machineId: string;
  partId: string;
  partCode: string;
  partName: string;
  processStageId: string;
  processStageName: string;
  stepId: string;
  stepName: string;
  moldId: string | null;
  moldCode: string;
  operationGroupId?: string;
  groupType?: OperationGroupType;
  quantity: number;
  /** ISO datetime strings 'YYYY-MM-DDTHH:mm' */
  startTime: string;
  setupMinutes: number;
  machiningMinutes: number;
  teardownMinutes: number;
  status: TaskExecutionStatus;
  isMerged?: boolean;
  mergedSources?: MergedSourcePlan[];
  cavityDetails?: CavityDetailItem[];
  note?: string;
}

export type OptimizationGoal =
  | 'reduce_mold_changes'
  | 'reduce_idle_time'
  | 'minimize_makespan'
  | 'balance_load';

export type OptimizationScopeMode = 'day' | 'week';

export interface OptimizationConfig {
  targetDate: string; // YYYY-MM-DD
  scopeMode?: OptimizationScopeMode;
  machineScope: 'all' | string;
  goal: OptimizationGoal;
  keepInProgressAndDone: boolean;
  respectStepOrder: boolean;
  suggestMergeCompatible: boolean;
  allowCompatibleMachineSwitch: boolean;
}

export interface OptimizationAdjustment {
  planCode: string;
  partCode: string;
  partName: string;
  oldMachineCode: string;
  newMachineCode: string;
  oldStart: string;
  newStart: string;
  oldEnd: string;
  newEnd: string;
  reason: string;
}

export interface ScheduleMetrics {
  totalMachiningMinutes: number;
  totalMoldChangeMinutes: number;
  totalIdleMinutes: number;
  setupCount: number;
  teardownCount: number;
}

export interface OptimizationResult {
  config: OptimizationConfig;
  beforeTasks: ScheduleTask[];
  afterTasks: ScheduleTask[];
  beforeMetrics: ScheduleMetrics;
  afterMetrics: ScheduleMetrics;
  adjustedCount: number;
  savedMinutes: number;
  adjustments: OptimizationAdjustment[];
}

export interface JobAssignmentNode {
  id: string;
  partId: string;
  partCode: string;
  partName: string;
  processStageId: string;
  processStageName: string;
  materialCode: string;
  materialName: string;
  dimensions: string;
  level: number;
  bomFactor: number;
  /** Số lượng chi tiết gốc */
  quantity: number;
  /** Số lượng/bộ (trực tiếp hoặc quy đổi theo BOM từ gốc) */
  quantityPerSet: number;
  /** Số lượng/đơn hàng = quantity * quantityPerSet */
  orderQuantity: number;
  isAssembly: boolean;
  children: JobAssignmentNode[];
}

export interface JobAssignmentRecord {
  id: string;
  assignmentCode: string;
  batchId?: string;
  batchCode?: string;
  productionOrderId?: string;
  productionOrderCode?: string;
  assignmentType: 'assembly' | 'single';
  sourceAssemblyPartId?: string;
  sourceAssemblyCode?: string;
  sourceAssemblyName?: string;
  partId: string;
  partCode: string;
  partName: string;
  processStageId: string;
  processStageName: string;
  materialCode: string;
  materialName: string;
  dimensions: string;
  quantity: number;
  quantityPerSet: number;
  orderQuantity: number;
  machineId: string;
  assignedDate: string; // YYYY-MM-DD
  status: TaskExecutionStatus;
  linkedTaskIds: string[];
}

export interface Storage {
  id: string;
  code: string;
  name: string;
  description?: string;
}

export interface StorageLocation {
  id: string;
  storageId: string;
  code: string;
  name: string;
  description?: string;
}

export interface Floor {
  id: string;
  storageLocationId: string;
  code: string;
  name: string;
  description?: string;
}

export interface QtsxSimulationDb {
  processStages: ProcessStage[];
  materials: MaterialItem[];
  productionOrders: ProductionOrder[];
  machines: Machine[];
  molds: Mold[];
  parts: ProductionPart[];
  operationGroups: MoldOperationGroup[];
  scheduleTasks: ScheduleTask[];
  jobAssignments: JobAssignmentRecord[];
  storages: Storage[];
  storageLocations: StorageLocation[];
  floors: Floor[];
}

export interface FlattenedTreeRow {
  rowKey: string;
  part: ProductionPart;
  level: number;
  parentRowKey: string | null;
  rootPartId: string;
  isAssembly: boolean;
  hasChildren: boolean;
  /** Số lượng/bộ (trực tiếp hoặc quy đổi từ gốc theo cấp BOM) */
  quantityPerSet: number;
  /** Số lượng/đơn hàng (nhân từ đơn hàng gốc) */
  orderQuantity: number;
  /** Số lượng/chi tiết = quantityPerSet * orderQuantity */
  totalPartQuantity: number;
}
