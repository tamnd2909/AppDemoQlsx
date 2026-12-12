/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { QtsxProvider, useQtsx } from './context/QtsxContext';
import { AppShell } from './components/layout/AppShell';
import { FeedbackOverlays } from './components/common/FeedbackOverlays';
import { MasterMachinePage } from './components/master/MasterMachinePage';
import { MasterMoldPage } from './components/master/MasterMoldPage';
import { MasterPartPage } from './components/master/MasterPartPage';
import { MasterStagePage } from './components/master/MasterStagePage';
import { OperationGroupPage } from './components/master/OperationGroupPage';
import { MasterWarehousePage } from './components/master/MasterWarehousePage';
import { JobAssignmentPage } from './components/job-assignment/JobAssignmentPage';
import { MachineSchedulePage } from './components/schedule/MachineSchedulePage';

const ActiveWorkspace: React.FC = () => {
  const { activeMenu } = useQtsx();

  switch (activeMenu) {
    case 'giao-viec':
      return <JobAssignmentPage />;
    case 'lich-phan-bo':
      return <MachineSchedulePage />;
    case 'may':
      return <MasterMachinePage />;
    case 'khuon':
      return <MasterMoldPage />;
    case 'chi-tiet':
      return <MasterPartPage />;
    case 'cong-doan':
      return <MasterStagePage />;
    case 'nhom-gia-cong':
      return <OperationGroupPage />;
    case 'kho':
      return <MasterWarehousePage />;
    default:
      return <JobAssignmentPage />;
  }
};

export default function App() {
  return (
    <QtsxProvider>
      <AppShell>
        <ActiveWorkspace />
      </AppShell>
      <FeedbackOverlays />
    </QtsxProvider>
  );
}
