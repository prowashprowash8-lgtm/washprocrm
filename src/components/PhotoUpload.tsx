import React, { useState } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { uploadLaveriePhoto, deleteLaveriePhoto } from '../lib/supabase';

interface PhotoUploadProps {
  laverieId: string;
  photos: string[];
  onPhotosChange: (photos: string[]) => void;
  maxPhotos?: number;
}

export default function PhotoUpload({ 
  laverieId, 
  photos, 
  onPhotosChange,
  maxPhotos = 5 
}: PhotoUploadProps) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (photos.length >= maxPhotos) {
      alert(`Maximum ${maxPhotos} photos autorisées`);
      return;
    }

    setUploading(true);
    try {
      const newPhotos = [...photos];
      for (let i = 0; i < files.length && newPhotos.length < maxPhotos; i++) {
        const url = await uploadLaveriePhoto(files[i], laverieId);
        newPhotos.push(url);
      }
      onPhotosChange(newPhotos);
    } catch (error) {
      console.error('Erreur upload:', error);
      alert('Erreur lors de l\'upload');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (photoUrl: string) => {
    try {
      await deleteLaveriePhoto(photoUrl);
      onPhotosChange(photos.filter(p => p !== photoUrl));
    } catch (error) {
      console.error('Erreur suppression:', error);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700">
          Photos ({photos.length}/{maxPhotos})
        </label>
        {photos.length < maxPhotos && (
          <label className="cursor-pointer inline-flex items-center px-3 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            <Upload className="h-4 w-4 mr-2" />
            {uploading ? 'Upload...' : 'Ajouter'}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        )}
      </div>

      {photos.length === 0 ? (
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
          <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
          <p className="mt-2 text-sm text-gray-500">Aucune photo</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {photos.map((photo, index) => (
            <div key={photo} className="relative group">
              <img
                src={photo}
                alt={`Photo ${index + 1}`}
                className="w-full h-32 object-cover rounded-lg"
              />
              <button
                onClick={() => handleDelete(photo)}
                className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
