import React, { useState } from 'react';

import AppShell from "../../components/layout/AppShell";
import SettingsSidebar from '../../partials/settings/SettingsSidebar';
import AccountPanel from '../../partials/settings/AccountPanel';

function Account() {


  return (
    <AppShell title="Account" path="/settings/account" width="none">
          <div className="px-4 sm:px-6 lg:px-8 py-8 w-full max-w-9xl mx-auto">

            {/* Page header */}
            <div className="mb-8">
              {/* Title */}
              <h1 className="text-2xl md:text-3xl text-slate-900 font-bold tracking-tight">Account Settings</h1>
            </div>

            {/* Content */} 
            <div className="nf-panel-strong rounded-2xl mb-8">
              <div className="flex flex-col md:flex-row md:-mr-px">
                <SettingsSidebar />
                <AccountPanel />
              </div>
            </div>

          </div>
        
      
    </AppShell>
  );
}

export default Account;

