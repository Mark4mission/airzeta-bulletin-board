import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { ArrowLeft, Paperclip, X, UploadCloud, AlertCircle } from 'lucide-react';

export default function PostEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userData } = useAuth();
  
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');

  const MAX_FILE_SIZE_MB = userData?.role === 'hq_admin' ? 100 : 50;
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  const quillModules = {
    toolbar: [
      [{ 'header': [1, 2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      ['link', 'image'],
      ['clean']
    ],
  };

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const docRef = doc(db, 'bulletinPosts', id);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          const data = docSnap.data();
          setTitle(data.title);
          setContent(data.content);
          setExistingAttachments(data.attachments || []);
        } else {
          navigate('/');
        }
      } catch (err) {
        console.error("Error fetching post:", err);
        setError("Failed to load directive details.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchPost();
  }, [id, navigate]);

  const handleFileChange = (e) => {
    setError('');
    const selectedFiles = Array.from(e.target.files);
    const validFiles = selectedFiles.filter(file => {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`File "${file.name}" exceeds the ${MAX_FILE_SIZE_MB}MB limit.`);
        return false;
      }
      return true;
    });
    setNewFiles(prev => [...prev, ...validFiles]);
  };

  const removeExistingFile = (indexToRemove) => {
    setExistingAttachments(existingAttachments.filter((_, index) => index !== indexToRemove));
  };

  const removeNewFile = (indexToRemove) => {
    setNewFiles(newFiles.filter((_, index) => index !== indexToRemove));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Title and content are required.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    const uploadedAttachments = [...existingAttachments]; // 기존 파일 유지

    try {
      // 새로 추가된 파일이 있다면 업로드
      if (newFiles.length > 0) {
        for (let i = 0; i < newFiles.length; i++) {
          const file = newFiles[i];
          const storageRef = ref(storage, `bulletin_attachments/${Date.now()}_${file.name}`);
          const uploadTask = uploadBytesResumable(storageRef, file);

          await new Promise((resolve, reject) => {
            uploadTask.on(
              'state_changed',
              (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(((i + progress / 100) / newFiles.length) * 100);
              },
              (err) => reject(err),
              async () => {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                uploadedAttachments.push({
                  name: file.name,
                  size: file.size,
                  type: file.type,
                  url: downloadURL
                });
                resolve();
              }
            );
          });
        }
      }

      // Firestore 문서 업데이트
      const postRef = doc(db, 'bulletinPosts', id);
      await updateDoc(postRef, {
        title: title.trim(),
        content: content,
        attachments: uploadedAttachments,
        // 수정 시 수신 확인 기록을 초기화하려면 아래 코드를 추가할 수 있습니다.
        // acknowledgedBy: [], 
      });

      navigate(`/post/${id}`);
      
    } catch (err) {
      console.error("Error updating post:", err);
      setError('Failed to update the directive. Please try again.');
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <div className="p-8 text-center text-slate-500">Loading editor...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(`/post/${id}`)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Edit Directive</h1>
          <p className="text-slate-500 text-sm">Update the guidelines or attachments</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 p-4 rounded-lg text-sm border border-red-100">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Directive Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Content & Details</label>
            <div className="bg-white border-slate-200 rounded-lg overflow-hidden">
              <ReactQuill theme="snow" value={content} onChange={setContent} modules={quillModules} className="h-64 mb-12" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Attachments</label>
            
            {/* 기존 파일 목록 */}
            {existingAttachments.length > 0 && (
              <div className="mb-4 space-y-2">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Current Files</p>
                <ul className="space-y-2">
                  {existingAttachments.map((file, index) => (
                    <li key={`existing-${index}`} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg shadow-sm">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <Paperclip className="w-5 h-5 text-slate-400 flex-shrink-0" />
                        <span className="text-sm text-slate-700 truncate">{file.name}</span>
                      </div>
                      <button type="button" onClick={() => removeExistingFile(index)} className="text-slate-400 hover:text-red-500 transition-colors p-1">
                        <X className="w-5 h-5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 새 파일 추가 영역 */}
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 border-dashed rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className="space-y-1 text-center">
                <UploadCloud className="mx-auto h-12 w-12 text-slate-400" />
                <div className="flex text-sm text-slate-600 justify-center">
                  <label className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500 px-2 py-1 shadow-sm border border-slate-200">
                    <span>Add more files</span>
                    <input type="file" multiple className="sr-only" onChange={handleFileChange} />
                  </label>
                </div>
              </div>
            </div>

            {/* 새로 추가된 파일 목록 */}
            {newFiles.length > 0 && (
              <ul className="mt-4 space-y-2">
                {newFiles.map((file, index) => (
                  <li key={`new-${index}`} className="flex items-center justify-between p-3 bg-white border border-blue-200 rounded-lg shadow-sm">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <Paperclip className="w-5 h-5 text-blue-400 flex-shrink-0" />
                      <span className="text-sm text-blue-700 truncate">{file.name}</span>
                      <span className="text-xs text-blue-400">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                    </div>
                    <button type="button" onClick={() => removeNewFile(index)} className="text-blue-400 hover:text-red-500 transition-colors p-1">
                      <X className="w-5 h-5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200">
            {isSubmitting && uploadProgress > 0 && uploadProgress < 100 && (
              <div className="mb-4">
                <div className="flex justify-between text-sm text-slate-600 mb-1">
                  <span>Uploading attachments...</span>
                  <span>{Math.round(uploadProgress)}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                </div>
              </div>
            )}
            
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => navigate(`/post/${id}`)} className="px-6 py-2.5 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 transition-colors" disabled={isSubmitting}>
                Cancel
              </button>
              <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2">
                {isSubmitting ? 'Updating...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}