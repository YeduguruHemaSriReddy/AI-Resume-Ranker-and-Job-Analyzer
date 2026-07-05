import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Target, TrendingUp, Users } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';

const Landing = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Navigation */}
      <nav className="fixed top-0 w-full bg-white/80 backdrop-blur-md z-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Target className="h-8 w-8 text-blue-600" />
            <span className="text-2xl font-bold text-slate-900">ResumeRank</span>
          </div>
          <div className="flex items-center space-x-4">
            <Link to="/login">
              <Button variant="ghost" data-testid="nav-login-btn">Login</Button>
            </Link>
            <Link to="/register">
              <Button className="bg-blue-600 hover:bg-blue-700 text-white" data-testid="nav-register-btn">
                Get Started <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-full mb-8 fade-in-up">
            <Sparkles className="h-4 w-4" />
            <span className="text-sm font-medium">AI-Powered Resume Analysis</span>
          </div>
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-slate-900 mb-6 fade-in-up" style={{animationDelay: '0.1s'}}>
            Rank Resumes with
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent"> AI Precision</span>
          </h1>
          <p className="text-lg sm:text-xl text-slate-600 max-w-3xl mx-auto mb-12 fade-in-up" style={{animationDelay: '0.2s'}}>
            Upload resumes, match with job descriptions, and get intelligent rankings powered by advanced NLP and machine learning.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4 fade-in-up" style={{animationDelay: '0.3s'}}>
            <Link to="/register">
              <Button size="lg" className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-6 text-lg" data-testid="hero-get-started-btn">
                Start Ranking Now <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="outline" className="px-8 py-6 text-lg border-2" data-testid="hero-login-btn">
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-slate-900 mb-4">Powerful Features</h2>
            <p className="text-lg text-slate-600">Everything you need to streamline your hiring process</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="card border-2 border-slate-200 hover:border-blue-400" data-testid="feature-card-ai">
              <CardContent className="p-8">
                <div className="h-14 w-14 bg-blue-100 rounded-xl flex items-center justify-center mb-6">
                  <Sparkles className="h-7 w-7 text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-3">AI-Powered Matching</h3>
                <p className="text-slate-600">Advanced NLP algorithms analyze resumes and job descriptions for semantic matching and skill extraction.</p>
              </CardContent>
            </Card>
            <Card className="card border-2 border-slate-200 hover:border-indigo-400" data-testid="feature-card-ranking">
              <CardContent className="p-8">
                <div className="h-14 w-14 bg-indigo-100 rounded-xl flex items-center justify-center mb-6">
                  <TrendingUp className="h-7 w-7 text-indigo-600" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-3">Smart Ranking System</h3>
                <p className="text-slate-600">Get weighted scores based on skills, experience, and semantic similarity with detailed breakdowns.</p>
              </CardContent>
            </Card>
            <Card className="card border-2 border-slate-200 hover:border-purple-400" data-testid="feature-card-admin">
              <CardContent className="p-8">
                <div className="h-14 w-14 bg-purple-100 rounded-xl flex items-center justify-center mb-6">
                  <Users className="h-7 w-7 text-purple-600" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-3">Admin Control Panel</h3>
                <p className="text-slate-600">Manage users, track uploads, view analytics, and maintain full control over your platform.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto bg-gradient-to-r from-blue-600 to-indigo-600 rounded-3xl p-12 text-center text-white">
          <h2 className="text-4xl font-bold mb-4">Ready to Transform Your Hiring?</h2>
          <p className="text-xl mb-8 text-blue-100">Join thousands of recruiters using AI-powered resume ranking</p>
          <Link to="/register">
            <Button size="lg" className="bg-white text-blue-600 hover:bg-blue-50 px-8 py-6 text-lg" data-testid="cta-get-started-btn">
              Get Started Free <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto text-center text-slate-600">
          <p>&copy; 2025 ResumeRank. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
