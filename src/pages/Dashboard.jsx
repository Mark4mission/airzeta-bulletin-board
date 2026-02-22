import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import { FileText, Plus, Clock } from 'lucide-react';

export default function Dashboard() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const { userData } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Firestore의 'bulletinPosts' 컬렉션에서 최신순으로 데이터 가져오기
    const q = query(collection(db, 'bulletinPosts'), orderBy('createdAt', 'desc'));

    // 실시간 리스너: 누군가 새 글을 쓰면 새로고침 없이 즉시 목록에 반영됨
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPosts(postData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching posts:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 날짜 포맷 변환 (예: Jan 15, 2026)
  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate();
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      {/* 상단 헤더 영역 */}
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Security Directives</h1>
          <p className="text-slate-500 text-sm mt-1">Check the latest HQ guidelines and updates</p>
        </div>
        
        {/* 권한 통제: 본사 관리자(hq_admin)일 때만 작성 버튼 표시 */}
        {userData?.role === 'hq_admin' && (
          <button
            onClick={() => navigate('/post/new')}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm"
          >
            <Plus className="w-5 h-5" />
            New Directive
          </button>
        )}
      </div>

      {/* 리스트 영역 */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex justify-center items-center h-48 text-slate-400">
            <Clock className="w-6 h-6 animate-spin mr-2" />
            <span>Loading directives...</span>
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-400">
            <FileText className="w-12 h-12 mb-3 text-slate-300" />
            <p>No security directives found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm uppercase tracking-wider">
                  <th className="px-6 py-2.5 font-semibold">Title</th>
                  <th className="px-6 py-2.5 font-semibold">Author</th>
                  <th className="px-6 py-2.5 font-semibold">Date</th>
                  <th className="px-6 py-2.5 font-semibold text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => (
                  <tr 
                    key={post.id}
                    onClick={() => navigate(`/post/${post.id}`)}
                    className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-2">
                      <div className="font-medium text-slate-800">{post.title}</div>
                    </td>
                    <td className="px-6 py-2 text-sm text-slate-600">
                      {post.authorName || 'HQ Admin'}
                    </td>
                    <td className="px-6 py-2 text-sm text-slate-500">
                      {formatDate(post.createdAt)}
                    </td>
                    <td className="px-6 py-2 text-center">
                      {/* 해당 지점이 수신 확인(Acknowledge)을 했는지 체크 */}
                      {post.acknowledgedBy?.includes(userData?.branchName) ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Acknowledged
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}