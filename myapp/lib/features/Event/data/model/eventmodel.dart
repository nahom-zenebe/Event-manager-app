import '../../domain/entities/event.dart';

class EventModel extends Event {
  EventModel({
    required String id,
    required String title,
    required String location,
    required String category,
    required String image,
    required String organizer,
    required DateTime startDate,
    required DateTime endDate,
  }) : super(
          id: id,
          title: title,
          location: location,
          category: category,
          image: image,
          organizer: organizer,
          startDate: startDate,
          endDate: endDate,
        );

  factory EventModel.fromJson(Map<String, dynamic> json) {
    // organizer may be a populated object or a string id
    String organizerStr = '';
    final org = json['orgnaizer'];
    if (org is Map) {
      organizerStr = org['name'] ?? org['_id']?.toString() ?? '';
    } else if (org != null) {
      organizerStr = org.toString();
    }

    // category may be a populated object or a string id
    String categoryStr = '';
    final cat = json['Category'];
    if (cat is Map) {
      categoryStr = cat['name'] ?? cat['_id']?.toString() ?? '';
    } else if (cat != null) {
      categoryStr = cat.toString();
    }

    return EventModel(
      id: json['_id']?.toString() ?? json['id']?.toString() ?? '',
      title: json['title'] ?? '',
      location: json['location'] ?? '',
      category: categoryStr,
      image: json['image'] ?? '',
      organizer: organizerStr,
      startDate: json['Startdate'] != null
          ? DateTime.parse(json['Startdate'])
          : DateTime.now(),
      endDate: json['Enddate'] != null
          ? DateTime.parse(json['Enddate'])
          : DateTime.now(),
    );
  }
}
