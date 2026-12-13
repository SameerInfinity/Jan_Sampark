import '../utils/json.dart';

/// A file attached to a record, with a signed URL valid for ten minutes.
class FileView {
  const FileView({
    required this.id,
    required this.originalName,
    required this.mimeType,
    required this.sizeBytes,
    required this.url,
  });

  factory FileView.fromJson(Json json) => FileView(
        id: str(json['id']),
        originalName: str(json['originalName'], 'file'),
        mimeType: str(json['mimeType']),
        sizeBytes: intOf(json['sizeBytes']),
        url: str(json['url']),
      );

  final String id;
  final String originalName;
  final String mimeType;
  final int sizeBytes;

  /// Relative to the server: `/api/v1/files/<id>/content?token=…`.
  final String url;

  bool get isImage => mimeType.startsWith('image/');
}
