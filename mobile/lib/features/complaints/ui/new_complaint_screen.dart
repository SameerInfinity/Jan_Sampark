import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart' show CancelToken;
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/providers.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/icons.dart';
import '../../../core/utils/revision.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/states.dart';
import '../../public/data/public_api.dart';
import '../../public/ui/locality_picker.dart';
import '../data/complaints_api.dart';

/// A photo picked for the complaint. Uploading starts as soon as it is
/// picked, so the submit button only has to send the ids.
class _Photo {
  _Photo({required this.path, required this.name});

  final String path;
  final String name;
  final CancelToken cancel = CancelToken();
  double progress = 0;
  String? fileId;
  Object? error;

  bool get uploading => fileId == null && error == null;
}

class NewComplaintScreen extends ConsumerStatefulWidget {
  const NewComplaintScreen({super.key});

  @override
  ConsumerState<NewComplaintScreen> createState() => _NewComplaintScreenState();
}

class _NewComplaintScreenState extends ConsumerState<NewComplaintScreen> {
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _address = TextEditingController();
  final _landmark = TextEditingController();
  final _picker = ImagePicker();
  final List<_Photo> _photos = <_Photo>[];

  ComplaintCategory? _category;
  String? _localityId;
  String? _localityName;
  bool _busy = false;
  Map<String, String> _errors = const <String, String>{};
  String? _formError;

  @override
  void initState() {
    super.initState();
    final home = ref.read(currentUserProvider)?.citizenProfile?.locality;
    if (home != null && home.id.isNotEmpty) {
      _localityId = home.id;
      _localityName = home.name;
    }
  }

  @override
  void dispose() {
    for (final p in _photos) {
      if (p.uploading) p.cancel.cancel();
    }
    _title.dispose();
    _description.dispose();
    _address.dispose();
    _landmark.dispose();
    super.dispose();
  }

  bool get _dirty =>
      _category != null || _title.text.isNotEmpty || _description.text.isNotEmpty || _photos.isNotEmpty;

  bool get _uploading => _photos.any((p) => p.uploading);

  Future<void> _addPhoto(int maxPhotos) async {
    final s = S.of(context);
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SheetBody(
        title: s.addPhoto,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_camera_outlined),
              title: Text(s.takePhoto),
              onTap: () => Navigator.of(sheetContext).pop(ImageSource.camera),
            ),
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: Text(s.chooseFromGallery),
              onTap: () => Navigator.of(sheetContext).pop(ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
    if (source == null || !mounted) return;

    final picked = <XFile>[];
    try {
      if (source == ImageSource.camera) {
        final file = await _picker.pickImage(source: ImageSource.camera, imageQuality: 80, maxWidth: 1920);
        if (file != null) picked.add(file);
      } else {
        picked.addAll(await _picker.pickMultiImage(imageQuality: 80, maxWidth: 1920));
      }
    } catch (e) {
      if (mounted) showSnack(context, s.couldNotOpenPhotos);
      return;
    }
    if (!mounted || picked.isEmpty) return;

    final room = maxPhotos - _photos.length;
    if (picked.length > room) showSnack(context, s.photoLimit(maxPhotos));
    for (final file in picked.take(room)) {
      final photo = _Photo(path: file.path, name: file.name.isEmpty ? 'photo.jpg' : file.name);
      setState(() => _photos.add(photo));
      unawaited(_upload(photo));
    }
  }

  Future<void> _upload(_Photo photo) async {
    try {
      final uploaded = await ref.read(apiClientProvider).upload(
            filePath: photo.path,
            fileName: photo.name,
            purpose: 'COMPLAINT_ATTACHMENT',
            cancelToken: photo.cancel,
            onProgress: (fraction) {
              if (mounted) setState(() => photo.progress = fraction);
            },
          );
      if (!mounted) return;
      setState(() => photo.fileId = uploaded.id);
    } on ApiException catch (e) {
      if (e.code == 'CANCELLED' || !mounted) return;
      setState(() => photo.error = e);
    } catch (e) {
      if (!mounted) return;
      setState(() => photo.error = e);
    }
  }

  void _retry(_Photo photo) {
    final again = _Photo(path: photo.path, name: photo.name);
    setState(() {
      final i = _photos.indexOf(photo);
      if (i >= 0) _photos[i] = again;
    });
    unawaited(_upload(again));
  }

  void _remove(_Photo photo) {
    if (photo.uploading) photo.cancel.cancel();
    setState(() => _photos.remove(photo));
  }

  Future<void> _pickLocality() async {
    final picked = await showLocalityPicker(context, selectedId: _localityId);
    if (picked == null || !mounted) return;
    setState(() {
      _localityId = picked.id;
      _localityName = picked.name;
      _errors = Map<String, String>.of(_errors)..remove('localityId');
    });
  }

  Map<String, String> _validate(S s) {
    final e = <String, String>{};
    if (_category == null) e['categoryId'] = s.errCategoryRequired;
    if (_localityId == null) e['localityId'] = s.errLocalityRequired;
    if (!Valid.length(_title.text, 5, 150)) e['title'] = s.errTitleLength;
    if (!Valid.length(_description.text, 20, 4000)) e['description'] = s.errDescriptionLength;
    return e;
  }

  Future<void> _submit() async {
    final s = S.of(context);
    final errors = _validate(s);
    final failed = _photos.any((p) => p.error != null);
    setState(() {
      _errors = errors;
      _formError = errors.isNotEmpty ? s.errFixFields : (failed ? s.errPhotoFailed : null);
    });
    if (errors.isNotEmpty || failed || _uploading) return;
    final category = _category;
    if (category == null) return;

    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    try {
      final created = await ref.read(complaintsApiProvider).create(
            categoryId: category.id,
            title: _title.text.trim(),
            description: _description.text.trim(),
            localityId: _localityId,
            address: _address.text.trim(),
            landmark: _landmark.text.trim(),
            attachmentIds: [for (final p in _photos) if (p.fileId != null) p.fileId!],
          );
      if (!mounted) return;
      ref.read(complaintsRevision.notifier).bump();
      context.pushReplacement('/complaints/${created.id}/submitted', extra: created);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _errors = e.fields.map((key, value) => MapEntry(key, s.serverFieldError(value)));
        _formError = s.errorText(e);
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _formError = s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _confirmLeave() async {
    final s = S.of(context);
    final leave = await confirmAction(
      context,
      title: s.discardComplaintTitle,
      message: s.discardComplaintBody,
      confirmLabel: s.discard,
      destructive: true,
    );
    if (leave && mounted) context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final categories = ref.watch(categoriesProvider);
    final config = ref.watch(configProvider).valueOrNull;
    final maxPhotos = config?.maxAttachments ?? 5;
    final formError = _formError;
    final category = _category;

    return PopScope(
      canPop: !_dirty && !_busy,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop && !_busy) _confirmLeave();
      },
      child: Scaffold(
        appBar: buildAppBar(context, title: s.newComplaint, bordered: true),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
            children: [
              FieldLabel(s.whatIsItAbout),
              categories.when(
                loading: () => const LoadingView(padding: EdgeInsets.all(Space.xl)),
                error: (error, _) => ErrorView(
                  error: error,
                  compact: true,
                  onRetry: () => ref.invalidate(categoriesProvider),
                ),
                data: (list) => _CategoryGrid(
                  categories: list,
                  selectedId: category?.id,
                  onSelect: (c) => setState(() {
                    _category = c;
                    _errors = Map<String, String>.of(_errors)..remove('categoryId');
                  }),
                ),
              ),
              if (_errors['categoryId'] != null) InlineError(_errors['categoryId']!),
              if (category != null)
                Padding(
                  padding: const EdgeInsets.only(top: Space.sm),
                  child: Text(s.slaHint(category.slaDays), style: theme.bodySmall?.copyWith(color: AppColors.text3)),
                ),
              const SizedBox(height: Space.xxl),
              FieldLabel(s.whereIsIt),
              PickerField(
                value: _localityName,
                placeholder: s.chooseLocality,
                icon: Icons.place_outlined,
                error: _errors['localityId'],
                onTap: _pickLocality,
              ),
              const SizedBox(height: Space.xl),
              LabeledField(
                label: s.complaintTitle,
                child: TextField(
                  controller: _title,
                  maxLength: 150,
                  textCapitalization: TextCapitalization.sentences,
                  textInputAction: TextInputAction.next,
                  onChanged: (_) => setState(() {}),
                  decoration: fieldDecoration(context, hint: s.complaintTitleHint, error: _errors['title']),
                ),
              ),
              const SizedBox(height: Space.md),
              LabeledField(
                label: s.describeProblem,
                helper: s.describeProblemHelp,
                child: TextField(
                  controller: _description,
                  minLines: 5,
                  maxLines: 10,
                  maxLength: 4000,
                  textCapitalization: TextCapitalization.sentences,
                  onChanged: (_) => setState(() {}),
                  decoration: fieldDecoration(context, hint: s.describeProblemHint, error: _errors['description']),
                ),
              ),
              const SizedBox(height: Space.xl),
              LabeledField(
                label: s.exactAddress,
                optional: true,
                child: TextField(
                  controller: _address,
                  maxLength: 300,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: fieldDecoration(
                    context,
                    hint: s.exactAddressHint,
                    error: _errors['address'],
                    counterText: '',
                  ),
                ),
              ),
              const SizedBox(height: Space.xl),
              LabeledField(
                label: s.landmark,
                optional: true,
                child: TextField(
                  controller: _landmark,
                  maxLength: 150,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: fieldDecoration(
                    context,
                    hint: s.landmarkHint,
                    error: _errors['landmark'],
                    counterText: '',
                  ),
                ),
              ),
              const SizedBox(height: Space.xl),
              FieldLabel(s.photos, optional: true),
              Text(s.photosHint(maxPhotos), style: theme.bodySmall?.copyWith(color: AppColors.text3)),
              const SizedBox(height: Space.md),
              _PhotoStrip(
                photos: _photos,
                canAdd: _photos.length < maxPhotos && !_busy,
                onAdd: () => _addPhoto(maxPhotos),
                onRemove: _remove,
                onRetry: _retry,
              ),
              const SizedBox(height: Space.x3),
              if (formError != null) InlineError(formError),
              const SizedBox(height: Space.sm),
              BusyButton(
                label: _uploading ? s.uploadingPhotos : s.submitComplaint,
                busy: _busy,
                onPressed: _uploading ? null : _submit,
              ),
              const SizedBox(height: Space.md),
              Text(s.submitNote, style: theme.bodySmall?.copyWith(color: AppColors.text3), textAlign: TextAlign.center),
            ],
          ),
        ),
      ),
    );
  }
}

class _CategoryGrid extends StatelessWidget {
  const _CategoryGrid({required this.categories, required this.selectedId, required this.onSelect});

  final List<ComplaintCategory> categories;
  final String? selectedId;
  final ValueChanged<ComplaintCategory> onSelect;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return GridView.count(
      crossAxisCount: 3,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      mainAxisSpacing: Space.sm,
      crossAxisSpacing: Space.sm,
      childAspectRatio: 0.92,
      children: [
        for (final c in categories)
          _CategoryTile(
            category: c,
            selected: c.id == selectedId,
            onTap: () => onSelect(c),
            style: theme.labelMedium,
          ),
      ],
    );
  }
}

class _CategoryTile extends StatelessWidget {
  const _CategoryTile({required this.category, required this.selected, required this.onTap, required this.style});

  final ComplaintCategory category;
  final bool selected;
  final VoidCallback onTap;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? AppColors.accentWash : AppColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.control),
          side: BorderSide(color: selected ? AppColors.accent : AppColors.outline, width: selected ? 1.5 : 1),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(Space.sm, Space.md, Space.sm, Space.sm),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(categoryIcon(category.icon), size: 22, color: selected ? AppColors.accent : AppColors.text2),
                const SizedBox(height: Space.sm),
                Text(
                  category.name,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: style?.copyWith(color: selected ? AppColors.accent : AppColors.text),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PhotoStrip extends StatelessWidget {
  const _PhotoStrip({
    required this.photos,
    required this.canAdd,
    required this.onAdd,
    required this.onRemove,
    required this.onRetry,
  });

  final List<_Photo> photos;
  final bool canAdd;
  final VoidCallback onAdd;
  final ValueChanged<_Photo> onRemove;
  final ValueChanged<_Photo> onRetry;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return Wrap(
      spacing: Space.sm,
      runSpacing: Space.sm,
      children: [
        for (final p in photos) _PhotoTile(photo: p, onRemove: () => onRemove(p), onRetry: () => onRetry(p)),
        if (canAdd)
          Semantics(
            button: true,
            label: s.addPhoto,
            child: Material(
              color: AppColors.surface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Radii.control),
                side: const BorderSide(color: AppColors.outlineStrong),
              ),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: onAdd,
                child: const SizedBox(
                  width: 88,
                  height: 88,
                  child: Icon(Icons.add_a_photo_outlined, size: 22, color: AppColors.text2),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _PhotoTile extends StatelessWidget {
  const _PhotoTile({required this.photo, required this.onRemove, required this.onRetry});

  final _Photo photo;
  final VoidCallback onRemove;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final failed = photo.error != null;
    return SizedBox(
      width: 88,
      height: 88,
      child: Stack(
        children: [
          Positioned.fill(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(Radii.control),
              child: Image.file(
                File(photo.path),
                fit: BoxFit.cover,
                cacheWidth: 264,
                errorBuilder: (context, error, stack) => const ColoredBox(color: AppColors.raised),
              ),
            ),
          ),
          if (photo.uploading || failed)
            Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: const Color(0x99000000),
                  borderRadius: BorderRadius.circular(Radii.control),
                ),
                child: Center(
                  child: failed
                      ? IconButton(
                          tooltip: s.retry,
                          onPressed: onRetry,
                          icon: const Icon(Icons.refresh, color: AppColors.white),
                        )
                      : SizedBox(
                          width: 28,
                          height: 28,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            value: photo.progress > 0 ? photo.progress : null,
                            color: AppColors.white,
                            backgroundColor: const Color(0x33FFFFFF),
                          ),
                        ),
                ),
              ),
            ),
          Positioned(
            top: 0,
            right: 0,
            child: Semantics(
              button: true,
              label: s.remove,
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: onRemove,
                child: Padding(
                  padding: const EdgeInsets.all(4),
                  child: Container(
                    width: 24,
                    height: 24,
                    decoration: const BoxDecoration(color: Color(0xCC171717), shape: BoxShape.circle),
                    child: const Icon(Icons.close, size: 14, color: AppColors.white),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
