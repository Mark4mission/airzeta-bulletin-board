import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { ArrowLeft, Paperclip, X, UploadCloud, AlertCircle } from 'lucide-react';

export default function PostWrite() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  
  const { currentUser, userData } = useAuth();
  const navigate = useNavigate();

  // 권한에 따른 파일 용량 제한 설정 (HQ: 100MB, Branch: 50MB)
  const MAX_FILE_SIZE_MB = userData?.role === 'hq_admin' ? 100 : 50;
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  // ReactQuill 툴바 설정 (이미지, 링크, 텍스트 포맷팅 포함)
  const quillModules = {
    toolbar: [
      [{ 'header': [1, 2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      ['link', 'image'],
      ['clean']
    ],
  };

  const handleFileChange = (e) => {
    setError('');
    const selectedFiles = Array.from(e.target.files);
    
    // 용량 체크 로직
    const validFiles = selectedFiles.filter(file => {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`File "${file.name}" exceeds the ${MAX_FILE_SIZE_MB}MB limit.`);
        return false;
      }
      return true;
    });

    setFiles(prev => [...prev, ...validFiles]);
  };

  const removeFile = (indexToRemove) => {
    setFiles(files.filter((_, index) => index !== indexToRemove));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Title and content are required.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    const uploadedAttachments = [];

    try {
      // 1. 첨부파일이 있다면 Firebase Storage에 순차적으로 업로드
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        // 파일명 중복 방지를 위해 현재 시간 타임스탬프 추가
        const storageRef = ref(storage, `bulletin_attachments/${Date.now()}_${file.name}`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        // 업로드 진행률 계산 (간단한 동기 처리를 위해 Promise 활용)
        await new Promise((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snapshot) => {
              const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
              // 여러 파일 업로드 시 전체적인 평균 진행률 계산
              setUploadProgress(((i + progress / 100) / files.length) * 100);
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

      // 2. Firestore에 게시물 데이터 저장
      await addDoc(collection(db, 'bulletinPosts'), {
        title: title.trim(),
        content: content,
        authorId: currentUser.uid,
        authorName: userData?.branchName || 'Unknown',
        authorRole: userData?.role || 'branch_user',
        attachments: uploadedAttachments,
        acknowledgedBy: [], // 수신 확인한 지점 목록 (초기값 빈 배열)
        createdAt: serverTimestamp(),
      });

      // 3. 작성이 완료되면 대시보드로 이동
      navigate('/');
      
    } catch (err) {
      console.error("Error submitting post:", err);
      setError('Failed to post the directive. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 헤더 및 뒤로가기 */}
      <div className="flex items-center gap-4 mb-6">
        <button 
          onClick={() => navigate('/')}
          className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">New Security Directive</h1>
          <p className="text-slate-500 text-sm">Create and broadcast a new guideline to branches</p>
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

          {/* 제목 입력 */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Directive Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              placeholder="Enter the title of the security directive"
            />
          </div>

          {/* 내용 입력 (ReactQuill 에디터) */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Content & Details</label>
            <div className="bg-white border-slate-200 rounded-lg overflow-hidden">
              {/* Quill 에디터는 기본적으로 이미지를 base64로 인코딩하여 본문에 즉시 삽입할 수 있도록 해줍니다. */}
              <ReactQuill 
                theme="snow"
                value={content}
                onChange={setContent}
                modules={quillModules}
                className="h-64 mb-12"
                placeholder="Type the detailed guidelines here... (You can paste images directly)"
              />
            </div>
          </div>

          {/* 파일 첨부 영역 */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Attachments (Max {MAX_FILE_SIZE_MB}MB per file)
            </label>
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 border-dashed rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
              <div className="space-y-1 text-center">
                <UploadCloud className="mx-auto h-12 w-12 text-slate-400" />
                <div className="flex text-sm text-slate-600 justify-center">
                  <label className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500 px-2 py-1 shadow-sm border border-slate-200">
                    <span>Select files</span>
                    <input type="file" multiple className="sr-only" onChange={handleFileChange} />
                  </label>
                  <p className="pl-2 flex items-center">or drag and drop</p>
                </div>
                <p className="text-xs text-slate-500">
                  PDF, DOCX, XLSX, JPG, PNG up to {MAX_FILE_SIZE_MB}MB
                </p>
              </div>
            </div>

            {/* 선택된 파일 목록 표시 */}
            {files.length > 0 && (
              <ul className="mt-4 space-y-2">
                {files.map((file, index) => (
                  <li key={index} className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg shadow-sm">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <Paperclip className="w-5 h-5 text-slate-400 flex-shrink-0" />
                      <span className="text-sm text-slate-700 truncate">{file.name}</span>
                      <span className="text-xs text-slate-400">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="text-slate-400 hover:text-red-500 transition-colors p-1"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 제출 버튼 및 프로그레스 바 */}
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
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-6 py-2.5 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 transition-colors"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isSubmitting ? 'Publishing...' : 'Publish Directive'}
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
}