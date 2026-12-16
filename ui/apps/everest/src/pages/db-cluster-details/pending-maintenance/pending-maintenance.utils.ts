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

import type { Instance } from 'shared-types/api.types';

const shellQuote = (value: string) =>
  /^[a-zA-Z0-9._-]+$/.test(value)
    ? value
    : `'${value.replaceAll("'", "'\\''")}'`;

export const buildApprovalCommand = (
  metadata: Instance['metadata'],
  approvalToken?: string
) => {
  const { name, namespace } = metadata ?? {};
  if (!name || !namespace || !approvalToken) {
    return null;
  }

  const patch = JSON.stringify({
    spec: { maintenance: { approved: approvalToken } },
  });

  return `kubectl patch instance/${shellQuote(name)} -n ${shellQuote(namespace)} --type=merge -p ${shellQuote(patch)}`;
};
