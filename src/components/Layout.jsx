import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { auth } from '../firebase/config';
import { signOut } from 'firebase/auth';
import { Shield, LogOut, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Layout() {
  const { userData } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* 상단 네비게이션 바 */}
      <header className="bg-slate-900 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            
            {/* 왼쪽 로고 영역 */}
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
              <Shield className="w-8 h-8 text-blue-400" />
              <span className="font-bold text-xl tracking-wider">
                AIRZETA <span className="text-slate-400 text-sm font-normal ml-2 hidden sm:inline">SECURITY BULLETIN</span>
              </span>
            </div>
            
            {/* 오른쪽 사용자 정보 및 로그아웃 */}
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {userData?.branchName || 'Loading...'} ({userData?.role === 'hq_admin' ? 'Admin' : 'Branch'})
                </span>
              </div>
              <button 
                onClick={handleLogout}
                className="flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* 메인 콘텐츠 영역 (각 페이지의 내용이 이 안에 들어감) */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}