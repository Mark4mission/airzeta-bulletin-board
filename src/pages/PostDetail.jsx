import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, deleteDoc, arrayUnion, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import { useReactToPrint } from 'react-to-print';
import 'react-quill-new/dist/quill.snow.css'; 
import { ArrowLeft, Printer, CheckCircle, Paperclip, Download, MessageSquare, Send, Users, AlertCircle, Edit, Trash2 } from 'lucide-react';

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userData, currentUser } = useAuth();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [allBranches, setAllBranches] = useState([]);
  
  const printRef = useRef(null);

  useEffect(() => {
    const fetchPost = async () => {
      const docRef = doc(db, 'bulletinPosts', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setPost({ id: docSnap.id, ...docSnap.data() });
      } else {
        navigate('/');
      }
      setLoading(false);
    };

    fetchPost();

    const q = query(collection(db, `bulletinPosts/${id}/comments`), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    if (userData?.role === 'hq_admin') {
      const fetchBranches = async () => {
        try {
          const branchSnap = await getDocs(collection(db, 'branchCodes'));
          setAllBranches(branchSnap.docs.map(doc => doc.id));
        } catch (error) {
          console.error("Error fetching branches:", error);
        }
      };
      fetchBranches();
    }

    return () => unsubscribe();
  }, [id, navigate, userData]);

  const handleAcknowledge = async () => {
    if (!userData?.branchName || post.acknowledgedBy?.includes(userData.branchName)) return;
    try {
      const postRef = doc(db, 'bulletinPosts', id);
      await updateDoc(postRef, { acknowledgedBy: arrayUnion(userData.branchName) });
      setPost(prev => ({ ...prev, acknowledgedBy: [...(prev.acknowledgedBy || []), userData.branchName] }));
    } catch (error) {
      console.error("Error acknowledging:", error);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await addDoc(collection(db, `bulletinPosts/${id}/comments`), {
        text: newComment.trim(),
        authorId: currentUser.uid,
        authorBranch: userData?.branchName || 'Unknown',
        authorRole: userData?.role || 'user',
        createdAt: serverTimestamp()
      });
      setNewComment('');
    } catch (error) {
      console.error("Error adding comment:", error);
    }
  };

  // 삭제 기능
  const handleDelete = async () => {
    const confirmDelete = window.confirm("Are you sure you want to delete this directive? This action cannot be undone.");
    if (confirmDelete) {
      try {
        await deleteDoc(doc(db, 'bulletinPosts', id));
        navigate('/');
      } catch (error) {
        console.error("Error deleting document: ", error);
        alert("Failed to delete the post.");
      }
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `AirZeta_Directive_${post?.title || 'Document'}`,
  });

  if (loading) return <div className="p-8 text-center text-slate-500">Loading directive details...</div>;
  if (!post) return null;

  const isAcknowledged = post.acknowledgedBy?.includes(userData?.branchName);
  const isBranchUser = userData?.role === 'branch_user';
  
  // 수정/삭제 권한 확인 (본사 관리자이거나 글 작성자 본인)
  const isAuthorOrAdmin = userData?.role === 'hq_admin' || currentUser?.uid === post.authorId;

  const renderAdminAckStatus = () => {
    if (userData?.role !== 'hq_admin' || allBranches.length === 0) return null;
    const ackList = post.acknowledgedBy || [];
    const totalCount = allBranches.length;
    const pendingList = allBranches.filter(b => !ackList.includes(b));
    const showAcknowledged = ackList.length < (totalCount / 2);

    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 print:hidden">
        <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-4">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" /> Acknowledge Status Tracker
          </h3>
          <span className="text-sm font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full border border-slate-200">
            {ackList.length} / {totalCount} Acknowledged
          </span>
        </div>
        {showAcknowledged ? (
          <div>
            <p className="text-sm font-semibold text-slate-600 mb-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" /> Branches that <span className="text-emerald-600">Acknowledged</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {ackList.map(branch => <span key={branch} className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-sm font-medium shadow-sm">{branch}</span>)}
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm font-semibold text-slate-600 mb-3 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500" /> Branches <span className="text-rose-600">Pending</span> Acknowledge
            </p>
            <div className="flex flex-wrap gap-2">
              {pendingList.map(branch => <span key={branch} className="px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-sm font-medium shadow-sm">{branch}</span>)}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-200 print:hidden">
        <button onClick={() => navigate('/')} className="flex items-center gap-2 text-slate-600 hover:text-blue-600 transition-colors font-medium">
          <ArrowLeft className="w-5 h-5" /> Back to Dashboard
        </button>
        <div className="flex gap-3">
          
          {/* 권한자용 수정/삭제 버튼 */}
          {isAuthorOrAdmin && (
            <>
              <button onClick={() => navigate(`/post/edit/${id}`)} className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors font-medium">
                <Edit className="w-5 h-5" /> Edit
              </button>
              <button onClick={handleDelete} className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium">
                <Trash2 className="w-5 h-5" /> Delete
              </button>
              <div className="w-px bg-slate-200 mx-1 self-stretch"></div> {/* 구분선 */}
            </>
          )}

          {isBranchUser && (
            <button
              onClick={handleAcknowledge}
              disabled={isAcknowledged}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${isAcknowledged ? 'bg-green-100 text-green-700 cursor-not-allowed' : 'bg-amber-100 text-amber-700 hover:bg-amber-200'}`}
            >
              <CheckCircle className="w-5 h-5" /> {isAcknowledged ? 'Acknowledged' : 'Acknowledge Receipt'}
            </button>
          )}
          <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors font-medium shadow-sm">
            <Printer className="w-5 h-5" /> Print to PDF
          </button>
        </div>
      </div>

      {renderAdminAckStatus()}

      <div ref={printRef} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden print:shadow-none print:border-none">
        <div className="border-b border-slate-200 p-8 bg-slate-50">
          <div className="flex justify-between items-start mb-4">
            <h1 className="text-3xl font-bold text-slate-900 leading-tight">{post.title}</h1>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-slate-600">
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-sm">
              <span className="font-semibold text-slate-500">From:</span> {post.authorName} ({post.authorRole === 'hq_admin' ? 'HQ' : 'Branch'})
            </div>
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-sm">
              <span className="font-semibold text-slate-500">Date:</span> 
              {post.createdAt?.toDate().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        <div className="p-8 min-h-[300px]">
          <div className="ql-editor prose prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: post.content }} />
        </div>

        {post.attachments && post.attachments.length > 0 && (
          <div className="p-8 border-t border-slate-200 bg-slate-50">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
              <Paperclip className="w-5 h-5" /> Attachments
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {post.attachments.map((file, index) => (
                <a key={index} href={file.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-sm transition-all print:border-slate-300">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="bg-blue-50 p-2 rounded-lg text-blue-600"><Download className="w-5 h-5" /></div>
                    <div>
                      <p className="text-sm font-medium text-slate-700 truncate max-w-[200px]">{file.name}</p>
                      <p className="text-xs text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden print:hidden">
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-bold text-slate-800">Questions & Comments ({comments.length})</h3>
        </div>
        
        <div className="p-6 space-y-6">
          {comments.length > 0 ? (
            <div className="space-y-4">
              {comments.map((comment) => (
                <div key={comment.id} className={`flex flex-col ${comment.authorRole === 'hq_admin' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-5 py-3 ${comment.authorRole === 'hq_admin' ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-slate-100 text-slate-800 rounded-tl-sm'}`}>
                    <div className="flex items-baseline justify-between gap-4 mb-1 border-b border-opacity-20 pb-1 border-current">
                      <span className="font-bold text-sm">{comment.authorBranch} {comment.authorRole === 'hq_admin' ? '(HQ Admin)' : ''}</span>
                      <span className="text-xs opacity-75">{comment.createdAt?.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{comment.text}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400">
              <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p>No comments or questions yet.</p>
            </div>
          )}

          <form onSubmit={handleAddComment} className="mt-6 flex gap-3">
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Ask a question or leave a comment..."
              className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none h-14"
              rows="1"
            />
            <button type="submit" disabled={!newComment.trim()} className="px-6 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 font-medium">
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}