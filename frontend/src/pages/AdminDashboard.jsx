import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Users, FileText, Briefcase, TrendingUp, LogOut, LayoutDashboard, Trash2, Lock, Unlock, Mail, Plus, Target } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../components/ui/alert-dialog';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AdminDashboard = ({ user, logout }) => {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState({});
  const [users, setUsers] = useState([]);
  const [uploads, setUploads] = useState({ resumes: [], jobs: [] });
  const [auditLogs, setAuditLogs] = useState([]);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  useEffect(() => {
    fetchAnalytics();
    fetchUsers();
    fetchUploads();
    fetchAuditLogs();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await axios.get(`${API}/admin/analytics`);
      setAnalytics(response.data);
    } catch (error) {
      toast.error('Failed to fetch analytics');
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API}/admin/users`);
      setUsers(response.data);
    } catch (error) {
      toast.error('Failed to fetch users');
    }
  };

  const fetchUploads = async () => {
    try {
      const response = await axios.get(`${API}/admin/uploads`);
      setUploads(response.data);
    } catch (error) {
      toast.error('Failed to fetch uploads');
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const response = await axios.get(`${API}/admin/audit-logs`);
      setAuditLogs(response.data);
    } catch (error) {
      toast.error('Failed to fetch audit logs');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const response = await axios.post(`${API}/admin/users/create`, { email: newUserEmail });
      toast.success(
        `User created! Temp password: ${response.data.temp_password}`,
        { duration: 10000 }
      );
      setNewUserEmail('');
      fetchUsers();
      fetchAnalytics();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create user');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    try {
      await axios.delete(`${API}/admin/users/${userId}`);
      toast.success(`User ${userName} deleted successfully`);
      fetchUsers();
      fetchAnalytics();
    } catch (error) {
      toast.error('Failed to delete user');
    }
  };

  const handleLockUser = async (userId, userName) => {
    try {
      await axios.put(`${API}/admin/users/${userId}/lock`);
      toast.success(`User ${userName} locked`);
      fetchUsers();
    } catch (error) {
      toast.error('Failed to lock user');
    }
  };

  const handleUnlockUser = async (userId, userName) => {
    try {
      await axios.put(`${API}/admin/users/${userId}/unlock`);
      toast.success(`User ${userName} unlocked`);
      fetchUsers();
    } catch (error) {
      toast.error('Failed to unlock user');
    }
  };

  const handleDeleteResume = async (resumeId) => {
    try {
      await axios.delete(`${API}/resumes/${resumeId}`);
      toast.success('Resume deleted successfully');
      fetchUploads();
      fetchAnalytics();
    } catch (error) {
      toast.error('Failed to delete resume');
    }
  };

  const handleDeleteJob = async (jobId) => {
    try {
      await axios.delete(`${API}/jobs/${jobId}`);
      toast.success('Job deleted successfully');
      fetchUploads();
      fetchAnalytics();
    } catch (error) {
      toast.error('Failed to delete job');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-purple-50 to-pink-50">
      {/* Navigation */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Target className="h-8 w-8 text-purple-600" />
            <span className="text-2xl font-bold text-slate-900">Admin Panel</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button variant="outline" onClick={() => navigate('/dashboard')} data-testid="nav-dashboard-btn">
              <LayoutDashboard className="mr-2 h-4 w-4" />
              User Dashboard
            </Button>
            <Button variant="outline" onClick={logout} data-testid="nav-logout-btn">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8" data-testid="admin-dashboard-container">
        <h1 className="text-4xl font-bold text-slate-900 mb-8">Admin Dashboard</h1>

        {/* Analytics Cards */}
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <Card className="border-2 border-purple-200" data-testid="analytics-users">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Total Users</CardTitle>
              <Users className="h-5 w-5 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{analytics.total_users || 0}</div>
            </CardContent>
          </Card>
          <Card className="border-2 border-blue-200" data-testid="analytics-resumes">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Total Resumes</CardTitle>
              <FileText className="h-5 w-5 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{analytics.total_resumes || 0}</div>
            </CardContent>
          </Card>
          <Card className="border-2 border-indigo-200" data-testid="analytics-jobs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Total Jobs</CardTitle>
              <Briefcase className="h-5 w-5 text-indigo-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{analytics.total_jobs || 0}</div>
            </CardContent>
          </Card>
          <Card className="border-2 border-green-200" data-testid="analytics-rankings">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Total Rankings</CardTitle>
              <TrendingUp className="h-5 w-5 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{analytics.total_rankings || 0}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="users" className="space-y-8">
          <TabsList className="grid w-full grid-cols-3 max-w-md">
            <TabsTrigger value="users" data-testid="tab-users">Users</TabsTrigger>
            <TabsTrigger value="uploads" data-testid="tab-uploads">Uploads</TabsTrigger>
            <TabsTrigger value="logs" data-testid="tab-logs">Logs</TabsTrigger>
          </TabsList>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-6">
            <Card data-testid="create-user-card">
              <CardHeader>
                <CardTitle>Create User by Email</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateUser} className="flex space-x-4" data-testid="create-user-form">
                  <div className="flex-1">
                    <Input
                      type="email"
                      placeholder="user@example.com"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      required
                      data-testid="new-user-email-input"
                    />
                  </div>
                  <Button type="submit" disabled={creatingUser} className="bg-purple-600 hover:bg-purple-700" data-testid="create-user-btn">
                    <Plus className="mr-2 h-4 w-4" />
                    {creatingUser ? 'Creating...' : 'Create User'}
                  </Button>
                </form>
                <p className="text-sm text-slate-500 mt-2">A temporary password will be generated and displayed</p>
              </CardContent>
            </Card>

            <Card data-testid="users-list-card">
              <CardHeader>
                <CardTitle>Manage Users ({users.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {users.map((u) => (
                    <div key={u.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200" data-testid={`user-item-${u.id}`}>
                      <div className="flex items-center space-x-4">
                        <div className="h-10 w-10 bg-purple-100 rounded-full flex items-center justify-center">
                          <Users className="h-5 w-5 text-purple-600" />
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{u.name}</p>
                          <p className="text-sm text-slate-500">{u.email}</p>
                        </div>
                        <Badge className={u.role === 'admin' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}>
                          {u.role}
                        </Badge>
                        {u.status === 'locked' && (
                          <Badge className="bg-yellow-100 text-yellow-700">Locked</Badge>
                        )}
                      </div>
                      <div className="flex space-x-2">
                        {u.status === 'active' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleLockUser(u.id, u.name)}
                            data-testid={`lock-user-${u.id}`}
                          >
                            <Lock className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleUnlockUser(u.id, u.name)}
                            data-testid={`unlock-user-${u.id}`}
                          >
                            <Unlock className="h-4 w-4" />
                          </Button>
                        )}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" data-testid={`delete-user-trigger-${u.id}`}>
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete User</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete {u.name} and all associated resumes, jobs, and rankings.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteUser(u.id, u.name)}
                                className="bg-red-600 hover:bg-red-700"
                                data-testid={`delete-user-confirm-${u.id}`}
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Uploads Tab */}
          <TabsContent value="uploads" className="space-y-6">
            <Card data-testid="resumes-manage-card">
              <CardHeader>
                <CardTitle>Manage Resumes ({uploads.resumes?.length || 0})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {uploads.resumes?.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No resumes found</p>
                  ) : (
                    uploads.resumes?.map((resume) => (
                      <div key={resume.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg" data-testid={`resume-manage-item-${resume.id}`}>
                        <div className="flex items-center space-x-3">
                          <FileText className="h-5 w-5 text-blue-600" />
                          <div>
                            <p className="font-medium text-slate-900">{resume.file_name}</p>
                            <p className="text-sm text-slate-500">By: {resume.user_id}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteResume(resume.id)} data-testid={`delete-resume-manage-${resume.id}`}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card data-testid="jobs-manage-card">
              <CardHeader>
                <CardTitle>Manage Jobs ({uploads.jobs?.length || 0})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {uploads.jobs?.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No jobs found</p>
                  ) : (
                    uploads.jobs?.map((job) => (
                      <div key={job.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg" data-testid={`job-manage-item-${job.id}`}>
                        <div className="flex items-center space-x-3">
                          <Briefcase className="h-5 w-5 text-indigo-600" />
                          <div>
                            <p className="font-medium text-slate-900">{job.title}</p>
                            <p className="text-sm text-slate-500">By: {job.user_id}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteJob(job.id)} data-testid={`delete-job-manage-${job.id}`}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Logs Tab */}
          <TabsContent value="logs">
            <Card data-testid="audit-logs-card">
              <CardHeader>
                <CardTitle>Audit Logs (Last 100)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {auditLogs.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No audit logs yet</p>
                  ) : (
                    auditLogs.map((log) => (
                      <div key={log.id} className="flex items-center justify-between p-3 bg-slate-50 rounded text-sm" data-testid={`audit-log-${log.id}`}>
                        <div>
                          <span className="font-medium text-slate-900">{log.action}</span>
                          <span className="text-slate-500"> on </span>
                          <span className="font-medium text-slate-900">{log.entity}</span>
                        </div>
                        <span className="text-slate-500">{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
