import { useState } from 'react';
import { toast } from 'sonner';
import {
  useCreatePropertyCheck,
  useDeletePropertyCheck,
  usePropertyChecks,
  useUpdatePropertyCheck,
} from '../../../features/checks/api.js';
import Button from '../../../components/ui/Button.jsx';
import Badge from '../../../components/ui/Badge.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import { Input, Label, Select } from '../../../components/ui/Field.jsx';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table.jsx';
import Pagination from '../../../components/ui/Pagination.jsx';
import { FullPageSpinner, ErrorBanner, EmptyState } from '../../../components/ui/Feedback.jsx';
import { formatDate, titleCase } from '../../../lib/format.js';

const STATUSES = ['needed', 'arranging', 'completed', 'notNeeded'];
const PAGE_SIZE = 20;

const DEFAULT_CHECKS = [
  { description: 'Confirmation of Instruction', type: 'preInstruction', status: 'completed' },
  { description: 'Signed Terms & Conditions', type: 'preInstruction', status: 'needed' },
  { description: 'Proof of ID and Address', type: 'preInstruction', status: 'needed' },
  { description: 'PrePaid Advertising', type: 'preInstruction', status: 'needed' },
  { description: 'BER Rating Cert', type: 'preInstruction', status: 'needed' },
  { description: 'BER Advisory Report', type: 'preInstruction', status: 'needed' },
  { description: 'Property Description', type: 'preInstruction', status: 'needed' },
  { description: 'Photos/Video', type: 'preInstruction', status: 'needed' },
  { description: "Solicitor's Details", type: 'preInstruction', status: 'needed' },
  { description: 'Service Charges', type: 'preInstruction', status: 'needed' },
  { description: 'Rent & Yields', type: 'preInstruction', status: 'needed' },
  { description: 'Certificates & Documents', type: 'preInstruction', status: 'needed' },
];

export default function ChecksTab({ propertyId }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = usePropertyChecks(propertyId, { page, pageSize: PAGE_SIZE });
  const createCheck = useCreatePropertyCheck(propertyId);
  const updateCheck = useUpdatePropertyCheck(propertyId);
  const deleteCheck = useDeletePropertyCheck(propertyId);

  const [addOpen, setAddOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [loadingChecks, setLoadingChecks] = useState(false);
  const [completingAll, setCompletingAll] = useState(false);

  const handleLoadChecks = async () => {
    setLoadingChecks(true);
    try {
      let successCount = 0;
      for (const check of DEFAULT_CHECKS) {
        try {
          await createCheck.mutateAsync(check);
          successCount += 1;
        } catch (err) {
          toast.error(`Failed to create "${check.description}": ${err.message}`);
        }
      }
      if (successCount > 0) {
        toast.success(`Loaded ${successCount} of ${DEFAULT_CHECKS.length} checks`);
      }
    } finally {
      setLoadingChecks(false);
    }
  };

  const handleCompleteAll = async () => {
    const incomplete = data.items.filter((check) => check.status !== 'completed');
    if (incomplete.length === 0) {
      toast.info('All checks are already completed');
      return;
    }
    setCompletingAll(true);
    try {
      let successCount = 0;
      for (const check of incomplete) {
        try {
          await updateCheck.mutateAsync({ checkId: check.id, body: { status: 'completed' }, etag: check._eTag });
          setPendingStatus((prev) => {
            const next = { ...prev };
            delete next[check.id];
            return next;
          });
          successCount += 1;
        } catch (err) {
          toast.error(`Failed to update "${check.description}": ${err.message}`);
        }
      }
      if (successCount > 0) {
        toast.success(`Marked ${successCount} of ${incomplete.length} checks as completed`);
      }
    } finally {
      setCompletingAll(false);
    }
  };

  const handleStatusSave = async (check) => {
    const status = pendingStatus[check.id] ?? check.status;
    if (status === check.status) return;
    try {
      await updateCheck.mutateAsync({ checkId: check.id, body: { status }, etag: check._eTag });
      toast.success('Check updated');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCheck.mutateAsync(deleteTarget.id);
      toast.success('Check deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="mb-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={handleLoadChecks} loading={loadingChecks}>
          Load checks
        </Button>
        {!isLoading && !isError && data.items.length > 0 && (
          <Button variant="secondary" onClick={handleCompleteAll} loading={completingAll}>
            All complete
          </Button>
        )}
        <Button onClick={() => setAddOpen(true)}>+ Add check</Button>
      </div>

      {isLoading ? (
        <FullPageSpinner />
      ) : isError ? (
        <ErrorBanner message={error.message} onRetry={refetch} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No checks recorded" message="Add a pre-instruction check to get started." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead className="h-10 px-4">Description</TableHead>
                <TableHead className="px-4">Type</TableHead>
                <TableHead className="px-4">Status</TableHead>
                <TableHead className="px-4">Updated</TableHead>
                <TableHead className="px-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((check) => {
                const currentStatus = pendingStatus[check.id] ?? check.status;
                const dirty = currentStatus !== check.status;
                return (
                  <TableRow key={check.id}>
                    <TableCell className="px-4 py-3 text-[13px] font-medium text-foreground">{check.description}</TableCell>
                    <TableCell className="px-4 py-3 text-[13px] text-muted-foreground">{titleCase(check.type)}</TableCell>
                    <TableCell className="px-4 py-3">
                      <Select
                        className="w-36"
                        value={currentStatus}
                        onChange={(e) =>
                          setPendingStatus({ ...pendingStatus, [check.id]: e.target.value })
                        }
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {titleCase(s)}
                          </option>
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-[13px] text-muted-foreground">{formatDate(check.modified)}</TableCell>
                    <TableCell className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        {dirty && (
                          <Button
                            size="sm"
                            onClick={() => handleStatusSave(check)}
                            loading={updateCheck.isPending}
                          >
                            Save
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-danger hover:bg-danger-bg"
                          onClick={() => setDeleteTarget(check)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <Pagination
            page={page}
            totalPages={data.totalPageCount}
            totalCount={data.totalCount}
            onPageChange={setPage}
          />
        </div>
      )}

      <AddCheckModal
        propertyId={propertyId}
        open={addOpen}
        onClose={() => setAddOpen(false)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete check"
        message={`Delete the check “${deleteTarget?.description}”? This can't be undone.`}
        confirmLabel="Delete"
        loading={deleteCheck.isPending}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function AddCheckModal({ propertyId, open, onClose }) {
  const createCheck = useCreatePropertyCheck(propertyId);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('needed');

  const reset = () => {
    setDescription('');
    setStatus('needed');
  };

  const handleCreate = async () => {
    if (!description.trim()) {
      toast.error('Description is required');
      return;
    }
    try {
      await createCheck.mutateAsync({
        description: description.trim(),
        type: 'preInstruction',
        status,
      });
      toast.success('Check added');
      reset();
      onClose();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Add pre-instruction check"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleCreate} loading={createCheck.isPending}>
            Add check
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="checkDescription">Description</Label>
          <Input
            id="checkDescription"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Proof of ownership"
            autoFocus
          />
        </div>
        <div>
          <Label htmlFor="checkStatus">Status</Label>
          <Select id="checkStatus" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {titleCase(s)}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </Modal>
  );
}
