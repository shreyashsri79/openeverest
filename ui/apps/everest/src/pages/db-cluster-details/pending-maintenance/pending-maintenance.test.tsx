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

import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Instance } from 'shared-types/api.types';
import { PendingMaintenance } from './pending-maintenance';
import { buildApprovalCommand } from './pending-maintenance.utils';

const metadata = { name: 'orders', namespace: 'production' };
const status: Instance['status'] = {
  pendingMaintenance: [
    {
      severity: 'RollingRestart',
      description: 'Restart replicas',
      approvalToken: 'restart-1',
    },
    {
      severity: 'Downtime',
      description: 'Replace storage',
      approvalToken: 'storage-2',
    },
  ],
};

describe('PendingMaintenance', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stays hidden without status and disappears when maintenance clears', () => {
    const { rerender } = render(<PendingMaintenance instance={{ metadata }} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(<PendingMaintenance instance={{ metadata, status }} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    rerender(
      <PendingMaintenance
        instance={{ metadata, status: { pendingMaintenance: [] } }}
      />
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the impact of each action and copies its own approval command', () => {
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<PendingMaintenance instance={{ metadata, status }} />);

    const [restart, storage] = screen.getAllByRole('listitem');
    expect(restart).toHaveTextContent('RollingRestart Restart replicas');
    expect(storage).toHaveTextContent('Downtime Replace storage');

    const restartCommand = `kubectl patch instance/orders -n production --type=merge -p '{"spec":{"maintenance":{"approved":"restart-1"}}}'`;
    const storageCommand = `kubectl patch instance/orders -n production --type=merge -p '{"spec":{"maintenance":{"approved":"storage-2"}}}'`;
    expect(restart).toHaveTextContent(restartCommand);
    expect(storage).toHaveTextContent(storageCommand);

    fireEvent.click(within(storage).getByRole('button'));
    expect(writeText).toHaveBeenCalledWith(storageCommand);
    fireEvent.click(within(restart).getByRole('button'));
    expect(writeText).toHaveBeenLastCalledWith(restartCommand);
  });

  it('keeps actions without tokens visible without offering an invalid patch', () => {
    const pending: Instance['status'] = {
      pendingMaintenance: [{ severity: 'Downtime', description: 'Restart' }],
    };
    render(<PendingMaintenance instance={{ metadata, status: pending }} />);

    expect(screen.getByRole('listitem')).toHaveTextContent('Downtime Restart');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText(/kubectl/)).not.toBeInTheDocument();
  });

  it('quotes shell arguments and preserves JSON escapes in the token', () => {
    const command = buildApprovalCommand(
      { name: "team's db", namespace: "ops' team" },
      `it's "ready" $(date)`
    );
    expect(command).toBe(
      String.raw`kubectl patch instance/'team'\''s db' -n 'ops'\'' team' --type=merge -p '{"spec":{"maintenance":{"approved":"it'\''s \"ready\" $(date)"}}}'`
    );
  });
});
