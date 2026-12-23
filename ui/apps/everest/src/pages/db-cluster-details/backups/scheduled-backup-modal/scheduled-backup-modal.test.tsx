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

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import type { Instance } from 'shared-types/api.types';
import { WizardMode } from 'shared-types/wizard.types';
import {
  BACKUP_CLASS_NAME,
  buildBackupInstance,
  buildProviderClass,
} from '../__mocks__/backups-mocks';
import { ScheduleModalContext } from '../backups.context';
import { ScheduledBackupModal } from './scheduled-backup-modal';

const updateInstance = vi.fn<(instance: Instance) => void>();
const mockBackupClasses = vi.fn();

vi.mock('hooks/api/db-instances/useUpdateDbInstance', () => ({
  useUpdateDbInstanceWithConflictRetry: () => ({
    mutate: updateInstance,
    isPending: false,
  }),
}));

vi.mock('hooks/api/backups/useBackups', () => {
  const result = { data: [] };
  return { useBackupsList: () => result };
});

vi.mock('hooks/api/backup-classes/useBackupClasses', () => {
  const schema = {};
  return {
    useBackupClassesList: () => mockBackupClasses(),
    useBackupClassUiSchema: () => schema,
  };
});

vi.mock('hooks/api/backup-storages/useBackupStorages', () => {
  const result = {
    data: [
      {
        metadata: { name: 'storage-a' },
        status: { conditions: [{ type: 'Accepted', status: 'True' }] },
      },
    ],
    isSuccess: true,
    isFetching: false,
  };
  return { useBackupStoragesByNamespace: () => result };
});

const renderModal = (
  instance: Instance,
  classes = [buildProviderClass(), buildProviderClass('second-class')]
) => {
  mockBackupClasses.mockReturnValue({ data: classes });
  updateInstance.mockClear();
  render(
    <ScheduleModalContext.Provider
      value={{
        instance,
        mode: WizardMode.New,
        setMode: vi.fn(),
        selectedScheduleName: '',
        setSelectedScheduleName: vi.fn(),
        openScheduleModal: true,
        setOpenScheduleModal: vi.fn(),
        openOnDemandModal: false,
        setOpenOnDemandModal: vi.fn(),
      }}
    >
      <ScheduledBackupModal />
    </ScheduleModalContext.Provider>
  );

  return screen.findByRole('combobox', { name: /backup class/i });
};

const submitSchedule = async () => {
  const submit = screen.getByRole('button', { name: 'Create' });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await waitFor(() => expect(updateInstance).toHaveBeenCalledTimes(1));
  const [[updated]] = updateInstance.mock.calls;
  return updated.spec.backup;
};

it('saves the selected backup class after the last schedule and storage are removed', async () => {
  const selector = await renderModal(buildBackupInstance([]));
  expect(selector).toHaveTextContent(BACKUP_CLASS_NAME);
  fireEvent.mouseDown(selector);
  fireEvent.click(await screen.findByRole('option', { name: 'second-class' }));
  expect(selector).toHaveTextContent('second-class');
  const backup = await submitSchedule();
  expect(backup?.classRef.name).toBe('second-class');
});

it('saves the displayed default when only a replacement class is available', async () => {
  const selector = await renderModal(buildBackupInstance([]), [
    buildProviderClass('second-class'),
  ]);
  expect(selector).toHaveTextContent('second-class');
  const backup = await submitSchedule();
  expect(backup?.classRef.name).toBe('second-class');
});

it.each([
  {
    scenario: 'a scheduled storage',
    schedules: [{ name: 'daily', enabled: true, cron: '0 2 * * *' }],
  },
  { scenario: 'a retained unused storage', schedules: [] },
])('keeps the class locked for $scenario', async ({ schedules }) => {
  const instance = buildBackupInstance([
    { storageRef: { name: 'storage-a' }, schedules },
  ]);
  const selector = await renderModal(instance);
  expect(selector).toHaveAttribute('aria-disabled', 'true');
  const backup = await submitSchedule();
  expect(backup?.classRef.name).toBe(BACKUP_CLASS_NAME);
  expect(backup?.storages?.[0].schedules).toHaveLength(schedules.length + 1);
});

it('keeps the class locked for volume snapshots without storages', async () => {
  const instance = buildBackupInstance([]);
  if (instance.spec.backup) {
    instance.spec.backup.volumeSnapshot = { className: 'snapshot-class' };
  }
  const selector = await renderModal(instance);
  expect(selector).toHaveAttribute('aria-disabled', 'true');
  const backup = await submitSchedule();
  expect(backup?.classRef.name).toBe(BACKUP_CLASS_NAME);
  expect(backup?.volumeSnapshot).toEqual({ className: 'snapshot-class' });
});
