'use client';

/**
 * Finance → Users: client accounts, a page of ten at a time, with add, edit,
 * delete, details and bookings history. On BoardUI kit parts since story 16.2:
 * same calls, bodies, page size and words (e2e/finance-daily-calls.spec.mjs).
 */
import { useState, useEffect, useRef } from 'react';
import {
  RiAddLine, RiDeleteBinLine, RiEditLine, RiEyeLine, RiHistoryLine, RiMore2Fill, RiSearchLine, RiUserLine, RiGroupLine,
} from '@remixicon/react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/admin/kit/RowMenu';
import { adminApi } from '@/lib/api/staff';
import UserModal from '@/components/finance/UserModal';
import ClientBookingsHistory from '@/components/finance/ClientBookingsHistory';
import { useNotification } from '@/contexts/NotificationContext';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { EmptyState } from '@/components/admin/kit';
import { CARD, FIELD, KitPage, PageSpinner, TABLE, TableScroll } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { AlertDialog, Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/board/base/modal/modal';
import { Pagination } from '@/components/board/base/pagination/pagination';
import { Spinner } from '@/components/board/base/spinner/spinner';
import LoadError from '@/components/finance/LoadError';
import { cx } from '@/lib/board/cx';
import { DELETION_WORDS, namesLeftWords } from '@/lib/admin/clientDeletion';

/** A read-only field in the details modal. */
function Field({ label, children, mono = false }) {
  return (
    <div>
      <div className="mb-1.5 text-caption-1-medium text-text-secondary">{label}</div>
      <div className={cx('rounded-lg border border-separator-border bg-background-full px-3 py-2 text-body-regular text-text-primary', mono && 'font-mono')}>
        {children}
      </div>
    </div>
  );
}

/** A titled group of fields in the details modal. */
function FieldGroup({ title, children }) {
  return (
    <div className="rounded-xl border border-separator-border bg-background-secondary-default p-4">
      <div className="mb-3 text-caption-1-semibold uppercase text-text-secondary">{title}</div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
    </div>
  );
}

export default function FinanceUsersPage() {
  const { showError, showSuccess } = useNotification();
  const { user, isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [isFullProfileOpen, setIsFullProfileOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [deletingUserId, setDeletingUserId] = useState(null);
  const [bookingsHistoryOpen, setBookingsHistoryOpen] = useState(false);
  const [bookingsHistoryUser, setBookingsHistoryUser] = useState(null);
  const hasLoadedOnceRef = useRef(false);
  const [loadError, setLoadError] = useState('');
  const loadSeq = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated()) {
        router.push('/');
        return;
      }
      if (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin')) {
        router.push('/');
        return;
      }
      loadUsers();
    }
  }, [authLoading, isAuthenticated, hasRole, router, currentPage]);

  useEffect(() => {
    if (authLoading || !user) return;
    if (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin')) return;
    if (currentPage !== 1) {
      setCurrentPage(1);
      return;
    }
    loadUsers();
  }, [debouncedSearchTerm]);

  const loadUsers = async () => {
    loadSeq.current += 1;
    const seq = loadSeq.current;
    try {
      setLoadError('');
      if (hasLoadedOnceRef.current) {
        setIsFetching(true);
      } else {
        setIsLoading(true);
      }
      const response = await adminApi.getUsers({
        page: currentPage,
        limit: 10,
        role: 'client',
        search: debouncedSearchTerm.trim() || undefined
      });

      if (loadSeq.current !== seq) return;
      if (!response?.success || !response.data) throw new Error(response?.message);
      const total = response.data.pagination?.total || 0;
      setUsers(response.data.users || []);
      setTotalUsers(total);
      setTotalPages(Math.max(1, Math.ceil(total / 10)));
      hasLoadedOnceRef.current = true;
    } catch (error) {
      if (loadSeq.current !== seq) return;
      setLoadError(error?.status === 403 ? 'Your login can’t open the client list. Please ask an admin.' : 'Failed to load users. Please try again.');
      setUsers([]);
      setTotalUsers(0);
      setTotalPages(1);
    } finally {
      if (loadSeq.current === seq) {
        setIsLoading(false);
        setIsFetching(false);
      }
    }
  };

  const handleAddUser = () => {
    setEditingUser(null);
    setIsUserModalOpen(true);
  };

  const handleEditUser = (userItem) => {
    setEditingUser(userItem);
    setIsUserModalOpen(true);
  };

  const handleDeleteUser = (userItem) => {
    setUserToDelete(userItem);
    setIsConfirmModalOpen(true);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete || deletingUserId) return;
    try {
      setDeletingUserId(userToDelete.id);
      const namesLeft = namesLeftWords(await adminApi.deleteUser(userToDelete.id));
      if (namesLeft) showSuccess(`User deleted successfully. ${namesLeft}`, 'Success', { duration: 0 });
      else showSuccess('User deleted successfully');
      setIsConfirmModalOpen(false);
      setUserToDelete(null);
      await loadUsers();
      return true;
    } catch (error) {
      console.error('Error deleting user:', error);
      // The notice opens under the question, so the question closes first.
      setIsConfirmModalOpen(false);
      setUserToDelete(null);
      // koott-b's own reason (a staff member who is also a client, a superadmin), when it gave one. Several
      // (409, an open refund and a session to come) each need something done first, so they stay to be read.
      const words = [error?.body?.message || 'Failed to delete user', 'Delete Error'];
      if (error?.status === 409) showError(...words, { duration: 0 });
      else showError(...words);
      // Already gone, or nobody knows: the list says what is there before anybody presses again.
      if (error?.status !== 409) loadUsers();
      return false;
    } finally {
      setDeletingUserId(null);
    }
  };

  const openFullProfile = (userItem) => {
    setSelectedUser(userItem);
    setIsFullProfileOpen(true);
  };

  const openBookingsHistory = (userItem) => {
    setBookingsHistoryUser(userItem);
    setBookingsHistoryOpen(true);
  };

  const handleUserModalClose = () => {
    setIsUserModalOpen(false);
    setEditingUser(null);
  };

  const handleUserModalSuccess = () => {
    handleUserModalClose();
    loadUsers();
    showSuccess(editingUser ? 'User updated successfully' : 'User added successfully');
  };

  const filteredUsers = users.filter(u => {
    const fullName = `${u.profile?.first_name || ''} ${u.profile?.last_name || ''}`.trim().toLowerCase() ||
                     u.name?.toLowerCase() || '';
    const email = u.email?.toLowerCase() || '';
    return !searchTerm ||
           fullName.includes(searchTerm.toLowerCase()) ||
           email.includes(searchTerm.toLowerCase());
  });

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getUserDisplayName = (u) =>
    u.name ||
    (u.profile?.first_name && u.profile?.last_name
      ? `${u.profile.first_name} ${u.profile.last_name}`.trim()
      : u.profile?.first_name ||
        u.profile?.child_name ||
        u.email?.split('@')[0] ||
        'No Name');

  if (authLoading || isLoading) {
    return <PageSpinner />;
  }

  return (
    <KitPage
      title="Users"
      description={totalUsers > 0 ? (
        <Chip variant="caption" color="soft">
          {totalUsers} {totalUsers === 1 ? 'User' : 'Users'}
        </Chip>
      ) : null}
      actions={<Button leadingIcon={RiAddLine} onClick={handleAddUser}>Add User</Button>}
    >
      {/* Search */}
      <div className={cx(CARD, 'p-4')}>
        <div className="relative w-full">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-icon-tertiary" aria-hidden />
          <input
            type="text"
            placeholder="Search by name or email..."
            aria-label="Search by name or email"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={cx(FIELD, 'w-full pl-9 pr-9')}
          />
          {isFetching && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground-icon-tertiary">
              <Spinner size="sm" aria-label="Loading" />
            </span>
          )}
        </div>
      </div>

      {/* Table */}
      {loadError ? <LoadError message={loadError} onRetry={loadUsers} retrying={isFetching} /> : <div className={cx(CARD, 'overflow-hidden')}>
        <TableScroll>
          <table className={cx(TABLE, 'min-w-full')}>
            <thead>
              <tr>
                <th className="text-left">Name</th>
                <th className="text-left">Email</th>
                <th className="text-left">Phone Number</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length > 0 ? filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td className="text-body-medium text-text-primary">{getUserDisplayName(u)}</td>
                  <td className="text-text-secondary">{u.email}</td>
                  <td className="text-text-secondary">{u.profile?.phone_number || 'Not provided'}</td>
                  <td className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {deletingUserId === u.id ? (
                        <div className="flex items-center gap-2 text-text-secondary">
                          <Spinner size="sm" aria-hidden />
                          <span className="text-caption-1-regular">Deleting...</span>
                        </div>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => openFullProfile(u)}>
                              <RiEyeLine className="size-4 text-foreground-icon-secondary" aria-hidden />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openBookingsHistory(u)}>
                              <RiHistoryLine className="size-4 text-foreground-icon-secondary" aria-hidden />
                              Bookings history
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleEditUser(u)} disabled={deletingUserId === u.id}>
                              <RiEditLine className="size-4 text-foreground-icon-secondary" aria-hidden />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleDeleteUser(u)} disabled={deletingUserId === u.id} className="text-text-destructive">
                              <RiDeleteBinLine className="size-4" aria-hidden />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="4" className="py-8 text-center text-text-secondary">
                    No users found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TableScroll>
      </div>}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center border-t border-separator-border pt-6">
          <Pagination page={currentPage} totalPages={totalPages} onChange={handlePageChange} />
        </div>
      )}

      {/* Empty state */}
      {!loadError && filteredUsers.length === 0 && (
        <EmptyState
          icon={RiGroupLine}
          message={(
            <>
              <span className="block text-body-semibold text-text-primary">No users found</span>
              <span className="mt-1 block">
                {searchTerm
                  ? 'Try adjusting your search criteria.'
                  : 'Get started by adding your first user.'}
              </span>
            </>
          )}
          actionLabel={searchTerm ? undefined : 'Add User'}
          onAction={searchTerm ? undefined : handleAddUser}
        />
      )}

      {/* User Modal (Add / Edit) */}
      {isUserModalOpen && (
        <UserModal
          isOpen={isUserModalOpen}
          onClose={handleUserModalClose}
          onSave={async (userData) => {
            if (editingUser && editingUser.id) {
              await adminApi.updateUser(editingUser.id, userData);
            } else {
              await adminApi.createUser(userData);
            }
            handleUserModalSuccess();
          }}
          user={editingUser}
          mode={editingUser ? 'edit' : 'add'}
        />
      )}

      {/* Confirm Delete */}
      <AlertDialog
        isOpen={isConfirmModalOpen}
        onOpenChange={(open) => {
          if (!open && !deletingUserId) {
            setIsConfirmModalOpen(false);
            setUserToDelete(null);
          }
        }}
        title="Delete User"
        description={`Are you sure you want to delete ${userToDelete?.name || userToDelete?.email || 'this user'}? ${DELETION_WORDS}`}
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        cancelLabel="Cancel"
        onConfirm={async () => {
          // A failed delete keeps the dialog open (the error shows as a notification).
          if (!(await confirmDeleteUser())) throw new Error('not deleted');
        }}
      />

      {/* Bookings History */}
      <ClientBookingsHistory
        isOpen={bookingsHistoryOpen}
        onClose={() => {
          setBookingsHistoryOpen(false);
          setBookingsHistoryUser(null);
        }}
        clientId={bookingsHistoryUser?.client_id || bookingsHistoryUser?.profile?.client_id || null}
        displayName={
          bookingsHistoryUser?.name ||
          (bookingsHistoryUser?.profile?.first_name && bookingsHistoryUser?.profile?.last_name
            ? `${bookingsHistoryUser.profile.first_name} ${bookingsHistoryUser.profile.last_name}`.trim()
            : bookingsHistoryUser?.email || '')
        }
      />

      {/* Full Profile */}
      {isFullProfileOpen && selectedUser && (
        <Modal isOpen onOpenChange={(open) => { if (!open) setIsFullProfileOpen(false); }} size="xl">
          <ModalHeader
            icon={RiUserLine}
            title={getUserDisplayName(selectedUser)}
            description={<span className="capitalize">{selectedUser.role || 'User'}</span>}
          />
          <ModalBody>
            {/* Focusable, so the keyboard can scroll a long profile (axe: scrollable-region-focusable). */}
            <div role="region" aria-label="User details" tabIndex={0} className="flex flex-col gap-5 rounded-lg pt-2 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
              <FieldGroup title="Basic Information">
                <Field label="ID" mono>{selectedUser.id || '—'}</Field>
                <Field label="Email">{selectedUser.email || 'Not provided'}</Field>
                <Field label="Phone Number">{selectedUser.profile?.phone_number || 'Not provided'}</Field>
              </FieldGroup>

              {selectedUser.role === 'client' && (selectedUser.profile?.child_name || selectedUser.profile?.child_age) && (
                <FieldGroup title="Child Information">
                  <Field label="Child Name">{selectedUser.profile?.child_name || 'Not provided'}</Field>
                  <Field label="Child Age">{selectedUser.profile?.child_age ? `${selectedUser.profile.child_age} years old` : 'Not provided'}</Field>
                </FieldGroup>
              )}

              {selectedUser.created_at && (
                <FieldGroup title="Account Information">
                  <Field label="Member Since">
                    {new Date(selectedUser.created_at).toLocaleDateString('en-US', {
                      year: 'numeric', month: 'long', day: 'numeric'
                    })}
                  </Field>
                  <Field label="Account Status">
                    <Chip variant="caption" color="lime">Active</Chip>
                  </Field>
                </FieldGroup>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="secondary" onClick={() => setIsFullProfileOpen(false)}>Close</Button>
            <Button
              onClick={() => {
                setIsFullProfileOpen(false);
                handleEditUser(selectedUser);
              }}
            >
              Edit Profile
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </KitPage>
  );
}
