import React, { useState } from 'react';

import AppShell, { APP_COLUMN } from "../../components/layout/AppShell";
import { PageHead } from "../../components/ui/PageHead";
import SettingsSidebar from '../../partials/settings/SettingsSidebar';
import AccountPanel from '../../partials/settings/AccountPanel';

function Account() {


  return (
    <AppShell title="Account" path="/settings/account" width="none">
          <div className={APP_COLUMN}>

            <div className="mb-8">
              <PageHead kicker="Settings" title="My account" />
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

