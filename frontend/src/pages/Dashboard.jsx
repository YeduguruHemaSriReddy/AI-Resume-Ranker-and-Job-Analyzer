import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, Briefcase, TrendingUp, LogOut, LayoutDashboard, Trash2, Plus, Target } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = ({ user, logout }) => {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [newJob, setNewJob] = useState({ title: '', description: '' });

  useEffect(() => {
    fetchResumes();
    fetchJobs();
  }, []);

  const fetchResumes = async () => {
    try {
      const response = await axios.get(`${API}/resumes`);
      setResumes(response.data);
    } catch (error) {
      toast.error('Failed to fetch resumes');
    }
  };

  const fetchJobs = async () => {
    try {
      const response = await axios.get(`${API}/jobs`);
      setJobs(response.data);
    } catch (error) {
      toast.error('Failed to fetch jobs');
    }
  };

  const onDropResume = useCallback(async (acceptedFiles) => {
    setUploading(true);
    for (const file of acceptedFiles) {
      const formData = new FormData();
      formData.append('file', file);

      try {
        await axios.post(`${API}/resumes/upload`, formData);
        toast.success(`${file.name} uploaded successfully`);
      } catch (error) {
        toast.error(`Failed to upload ${file.name}`);
      }
    }
    setUploading(false);
    fetchResumes();
  }, []);

  const { getRootProps: getResumeRootProps, getInputProps: getResumeInputProps, isDragActive: isResumeDragActive } = useDropzone({
    onDrop: onDropResume,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt']
    }
  });

  const handleCreateJob = async (e) => {
    e.preventDefault();
    try {
      const formData = new FormData();
      formData.append('title', newJob.title);
      formData.append('description', newJob.description);

      await axios.post(`${API}/jobs`, formData);
      toast.success('Job created successfully');
      setNewJob({ title: '', description: '' });
      fetchJobs();
    } catch (error) {
      toast.error('Failed to create job');
    }
  };

  const handleCalculateRankings = async (jobId) => {
    setCalculating(true);
    try {
      const response = await axios.post(`${API}/rankings/calculate/${jobId}`);
      toast.success('Rankings calculated successfully');
      setSelectedJob(jobId);
      fetchJobRankings(jobId);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to calculate rankings');
    } finally {
      setCalculating(false);
    }
  };

  const fetchJobRankings = async (jobId) => {
    try {
      const response = await axios.get(`${API}/rankings/job/${jobId}`);
      setRankings(response.data);
    } catch (error) {
      toast.error('Failed to fetch rankings');
    }
  };

  const handleDeleteResume = async (resumeId) => {
    try {
      await axios.delete(`${API}/resumes/${resumeId}`);
      toast.success('Resume deleted successfully');
      fetchResumes();
    } catch (error) {
      toast.error('Failed to delete resume');
    }
  };

  const handleDeleteJob = async (jobId) => {
    try {
      await axios.delete(`${API}/jobs/${jobId}`);
      toast.success('Job deleted successfully');
      fetchJobs();
    } catch (error) {
      toast.error('Failed to delete job');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Navigation */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Target className="h-8 w-8 text-blue-600" />
            <span className="text-2xl font-bold text-slate-900">ResumeRank</span>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-slate-600">Welcome, {user.name}</span>
            {user.role === 'admin' && (
              <Button variant="outline" onClick={() => navigate('/admin')} data-testid="nav-admin-btn">
                <LayoutDashboard className="mr-2 h-4 w-4" />
                Admin Panel
              </Button>
            )}
            <Button variant="outline" onClick={logout} data-testid="nav-logout-btn">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8" data-testid="dashboard-container">
        <h1 className="text-4xl font-bold text-slate-900 mb-8">Dashboard</h1>

        <Tabs defaultValue="upload" className="space-y-8">
          <TabsList className="grid w-full grid-cols-3 max-w-md">
            <TabsTrigger value="upload" data-testid="tab-upload">Upload</TabsTrigger>
            <TabsTrigger value="jobs" data-testid="tab-jobs">Jobs</TabsTrigger>
            <TabsTrigger value="rankings" data-testid="tab-rankings">Rankings</TabsTrigger>
          </TabsList>

          {/* Upload Tab */}
          <TabsContent value="upload" className="space-y-6">
            <Card data-testid="upload-resume-card">
              <CardHeader>
                <CardTitle>Upload Resumes</CardTitle>
                <CardDescription>Upload PDF, DOCX, or TXT files</CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  {...getResumeRootProps()}
                  className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition ${
                    isResumeDragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-blue-400'
                  }`}
                  data-testid="resume-dropzone"
                >
                  <input {...getResumeInputProps()} data-testid="resume-file-input" />
                  <Upload className="h-12 w-12 mx-auto mb-4 text-slate-400" />
                  <p className="text-slate-600 mb-2">
                    {isResumeDragActive ? 'Drop files here...' : 'Drag & drop resumes here, or click to browse'}
                  </p>
                  <p className="text-sm text-slate-500">Supports PDF, DOCX, TXT</p>
                </div>
                {uploading && (
                  <div className="mt-4">
                    <Progress value={60} className="w-full" />
                    <p className="text-sm text-slate-600 mt-2">Uploading...</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card data-testid="resumes-list-card">
              <CardHeader>
                <CardTitle>My Resumes ({resumes.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {resumes.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No resumes uploaded yet</p>
                  ) : (
                    resumes.map((resume) => (
                      <div key={resume.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg" data-testid={`resume-item-${resume.id}`}>
                        <div className="flex items-center space-x-3">
                          <FileText className="h-5 w-5 text-blue-600" />
                          <div>
                            <p className="font-medium text-slate-900">{resume.file_name}</p>
                            <p className="text-sm text-slate-500">
                              {resume.parsed_data?.name || 'N/A'} | {resume.parsed_data?.email || 'N/A'}
                            </p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteResume(resume.id)} data-testid={`delete-resume-${resume.id}`}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Jobs Tab */}
          <TabsContent value="jobs" className="space-y-6">
            <Card data-testid="create-job-card">
              <CardHeader>
                <CardTitle>Create Job Description</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateJob} className="space-y-4" data-testid="create-job-form">
                  <div>
                    <Label htmlFor="title">Job Title</Label>
                    <Input
                      id="title"
                      placeholder="e.g., Senior Software Engineer"
                      value={newJob.title}
                      onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                      required
                      data-testid="job-title-input"
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">Job Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Enter job requirements, skills, experience..."
                      rows={6}
                      value={newJob.description}
                      onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                      required
                      data-testid="job-description-textarea"
                    />
                  </div>
                  <Button type="submit" className="bg-blue-600 hover:bg-blue-700" data-testid="create-job-btn">
                    <Plus className="mr-2 h-4 w-4" />
                    Create Job
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card data-testid="jobs-list-card">
              <CardHeader>
                <CardTitle>My Job Descriptions ({jobs.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {jobs.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No jobs created yet</p>
                  ) : (
                    jobs.map((job) => (
                      <div key={job.id} className="p-4 bg-slate-50 rounded-lg" data-testid={`job-item-${job.id}`}>
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <Briefcase className="h-5 w-5 text-indigo-600" />
                            <div>
                              <h4 className="font-medium text-slate-900">{job.title}</h4>
                              <p className="text-sm text-slate-500">Skills: {job.required_skills.join(', ') || 'None detected'}</p>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700"
                              onClick={() => handleCalculateRankings(job.id)}
                              disabled={calculating}
                              data-testid={`calculate-rankings-${job.id}`}
                            >
                              <TrendingUp className="mr-2 h-4 w-4" />
                              {calculating ? 'Calculating...' : 'Rank'}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteJob(job.id)} data-testid={`delete-job-${job.id}`}>
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-slate-600 line-clamp-2">{job.description}</p>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Rankings Tab */}
          <TabsContent value="rankings" className="space-y-6">
            {rankings.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <TrendingUp className="h-16 w-16 mx-auto mb-4 text-slate-300" />
                  <p className="text-slate-500">No rankings yet. Calculate rankings for a job to see results.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <Card data-testid="rankings-chart-card">
                  <CardHeader>
                    <CardTitle>Score Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={rankings.slice(0, 10)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="resume_details.name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="score" fill="#3b82f6" name="Match Score" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card data-testid="rankings-list-card">
                  <CardHeader>
                    <CardTitle>Ranking Results</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {rankings.map((ranking, index) => (
                        <div key={ranking.id} className="p-6 bg-white border-2 border-slate-200 rounded-xl" data-testid={`ranking-item-${index}`}>
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center space-x-4">
                              <div className="text-3xl font-bold text-blue-600">#{ranking.rank}</div>
                              <div>
                                <h4 className="font-bold text-slate-900 text-lg">{ranking.resume_details?.name || 'Unknown'}</h4>
                                <p className="text-slate-600">{ranking.resume_details?.email}</p>
                              </div>
                            </div>
                            <Badge className="bg-blue-100 text-blue-700 text-lg px-4 py-2">
                              {ranking.score.toFixed(1)}%
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-4 mb-4">
                            <div>
                              <p className="text-sm text-slate-600">TF-IDF</p>
                              <p className="text-lg font-semibold">{ranking.breakdown.tfidf}%</p>
                            </div>
                            <div>
                              <p className="text-sm text-slate-600">Semantic</p>
                              <p className="text-lg font-semibold">{ranking.breakdown.semantic}%</p>
                            </div>
                            <div>
                              <p className="text-sm text-slate-600">Skills</p>
                              <p className="text-lg font-semibold">{ranking.breakdown.skills}%</p>
                            </div>
                          </div>
                          <div className="bg-slate-50 p-4 rounded-lg">
                            <h5 className="font-medium text-slate-900 mb-2">AI Feedback</h5>
                            <p className="text-sm text-slate-700 whitespace-pre-wrap">{ranking.feedback}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Dashboard;
