/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { QtsxProvider, useQtsx } from './context/QtsxContext';
import { AppShell } from './components/layout/AppShell';
import { FeedbackOverlays } from './components/common/FeedbackOverlays';
import { DashboardPage } from './components/pages/DashboardPage';
import { MoldManagementPage } from './components/pages/MoldManagementPage';
import { PartManagementPage } from './components/pages/PartManagementPage';
import { AssemblyManagementPage } from './components/pages/AssemblyManagementPage';
import { ProcessStagePage } from './components/pages/ProcessStagePage';
import { ProductManagementPage } from './components/pages/ProductManagementPage';
import { MachineManagementPage } from './components/pages/MachineManagementPage';
import { SharedCatalogPage } from './components/pages/SharedCatalogPage';
import { StructureLookupPage } from './components/pages/StructureLookupPage';

const ActiveWorkspace: React.FC = () => {
  const { activeMenu } = useQtsx();

  switch (activeMenu) {
    case 'dashboard':
      return <DashboardPage />;
    case 'khuon':
      return <MoldManagementPage />;
    case 'chi-tiet':
      return <PartManagementPage />;
    case 'cum':
      return <AssemblyManagementPage />;
    case 'cong-doan':
      return <ProcessStagePage />;
    case 'san-pham':
      return <ProductManagementPage />;
    case 'may':
      return <MachineManagementPage />;
    case 'loai-may':
      return <SharedCatalogPage catalogType="loaiMay" />;
    case 'loai-khuon':
      return <SharedCatalogPage catalogType="loaiKhuon" />;
    case 'vat-lieu':
      return <SharedCatalogPage catalogType="vatLieu" />;
    case 'vat-lieu-long-khuon':
      return <SharedCatalogPage catalogType="vatLieuLongKhuon" />;
    case 'luc-dap':
      return <SharedCatalogPage catalogType="lucDap" />;
    case 'loai-phoi':
      return <SharedCatalogPage catalogType="loaiPhoi" />;
    case 'don-vi-tinh':
      return <SharedCatalogPage catalogType="donViTinh" />;
    case 'vi-tri-luu-khuon':
      return <SharedCatalogPage catalogType="viTriLuuKhuon" />;
    case 'tra-cuu-chi-tiet':
      return <StructureLookupPage initialType="chi-tiet" />;
    case 'tra-cuu-cum':
      return <StructureLookupPage initialType="cum" />;
    case 'tra-cuu-san-pham':
      return <StructureLookupPage initialType="san-pham" />;
    case 'tra-cuu-quy-trinh':
      return <StructureLookupPage initialType="chi-tiet" processFocus />;
    default:
      return <DashboardPage />;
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
