// Copyright (C) 2026 The OpenEverest Contributors
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { Alert, AlertTitle, Box } from '@mui/material';
import { CodeCopyBlock } from '@percona/ui-lib';
import type { Instance } from 'shared-types/api.types';
import { Messages } from './pending-maintenance.messages';
import { buildApprovalCommand } from './pending-maintenance.utils';

interface PendingMaintenanceProps {
  instance?: Pick<Instance, 'metadata' | 'status'>;
}

export const PendingMaintenance = ({ instance }: PendingMaintenanceProps) => {
  const actions = instance?.status?.pendingMaintenance;
  if (!actions?.length) {
    return null;
  }

  return (
    <Alert severity="warning" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
      <AlertTitle>{Messages.title}</AlertTitle>
      {Messages.instructions}
      <Box component="ul" sx={{ m: 0, pl: 2 }}>
        {actions.map(({ approvalToken, severity, description }) => {
          const command = buildApprovalCommand(
            instance?.metadata,
            approvalToken
          );

          return (
            <Box
              component="li"
              key={approvalToken || description}
              sx={{ mt: 1 }}
            >
              <strong>{severity}</strong> {description}
              {command ? (
                <CodeCopyBlock message={command} showCopyButtonText />
              ) : (
                <Box>{Messages.unavailable}</Box>
              )}
            </Box>
          );
        })}
      </Box>
    </Alert>
  );
};
