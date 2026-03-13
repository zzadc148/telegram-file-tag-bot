function buildPhotoName(fileUniqueId) {
  return `photo_${fileUniqueId}.jpg`;
}

export function extractMediaMetadata(message) {
  if (message?.document) {
    const document = message.document;
    return {
      id: document.file_unique_id,
      file_id: document.file_id,
      file_unique_id: document.file_unique_id,
      file_name: document.file_name || `document_${document.file_unique_id}`,
      media_type: "document",
      mime_type: document.mime_type || "application/octet-stream",
      file_size: document.file_size || null,
      chat_id: message.chat.id,
      message_id: message.message_id,
    };
  }

  if (message?.photo?.length) {
    const photo = message.photo[message.photo.length - 1];
    return {
      id: photo.file_unique_id,
      file_id: photo.file_id,
      file_unique_id: photo.file_unique_id,
      file_name: buildPhotoName(photo.file_unique_id),
      media_type: "photo",
      mime_type: "image/jpeg",
      file_size: photo.file_size || null,
      chat_id: message.chat.id,
      message_id: message.message_id,
    };
  }

  if (message?.video) {
    const video = message.video;
    return {
      id: video.file_unique_id,
      file_id: video.file_id,
      file_unique_id: video.file_unique_id,
      file_name: video.file_name || `video_${video.file_unique_id}.mp4`,
      media_type: "video",
      mime_type: video.mime_type || "video/mp4",
      file_size: video.file_size || null,
      chat_id: message.chat.id,
      message_id: message.message_id,
    };
  }

  if (message?.audio) {
    const audio = message.audio;
    return {
      id: audio.file_unique_id,
      file_id: audio.file_id,
      file_unique_id: audio.file_unique_id,
      file_name: audio.file_name || `audio_${audio.file_unique_id}.mp3`,
      media_type: "audio",
      mime_type: audio.mime_type || "audio/mpeg",
      file_size: audio.file_size || null,
      chat_id: message.chat.id,
      message_id: message.message_id,
    };
  }

  return null;
}
