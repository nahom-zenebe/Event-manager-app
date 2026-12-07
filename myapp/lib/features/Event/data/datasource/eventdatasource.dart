import 'dart:convert';
import 'package:http/http.dart' as http;
import '../model/eventmodel.dart';

class EventDataSource {
  final String baseApi = "http://10.0.2.2:5002/api/event";

  Future<EventModel> createEvent(String title, String location, String category,
      String image, String organizer, DateTime startDate, DateTime endDate) async {
    final response = await http.post(
      Uri.parse("$baseApi/createevent"),
      body: jsonEncode({
        'title': title,
        'location': location,
        'category': category,
        'image': image,
        'organizer': organizer,
        'Startdate': startDate.toIso8601String(),
        'Enddate': endDate.toIso8601String(),
      }),
      headers: {'Content-Type': 'application/json'},
    );
    if (response.statusCode == 201) {
      final data = jsonDecode(response.body);
      return EventModel.fromJson(data['event']);
    } else {
      throw Exception("Event creation failed: ${response.body}");
    }
  }

  Future<void> deleteEvent(String id) async {
    final response = await http.delete(Uri.parse("$baseApi/$id"));
    if (response.statusCode != 200) {
      throw Exception("Event deletion failed");
    }
  }

  Future<EventModel> updateEvent(String id, String title, String location,
      String category, String image, String organizer,
      DateTime startDate, DateTime endDate) async {
    final response = await http.put(
      Uri.parse("$baseApi/$id"),
      body: jsonEncode({
        'title': title,
        'location': location,
        'category': category,
        'image': image,
        'organizer': organizer,
        'Startdate': startDate.toIso8601String(),
        'Enddate': endDate.toIso8601String(),
      }),
      headers: {'Content-Type': 'application/json'},
    );
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return EventModel.fromJson(data['event']);
    } else {
      throw Exception("Event update failed");
    }
  }

  Future<List<EventModel>> getAllEvents() async {
    final response = await http.get(Uri.parse("$baseApi/getallevents"));
    if (response.statusCode == 200) {
      List<dynamic> jsonList = jsonDecode(response.body);
      return jsonList.map((json) => EventModel.fromJson(json)).toList();
    } else {
      throw Exception("Failed to fetch events");
    }
  }

  Future<List<EventModel>> searchEvent({
    String? title,
    String? location,
    String? category,
    String? organizer,
    DateTime? startDate,
    DateTime? endDate,
  }) async {
    final params = <String, String>{};
    if (title != null && title.isNotEmpty) params['title'] = title;
    if (location != null && location.isNotEmpty) params['location'] = location;
    if (category != null && category.isNotEmpty) params['category'] = category;
    if (organizer != null && organizer.isNotEmpty) params['organizer'] = organizer;
    if (startDate != null) params['startDate'] = startDate.toIso8601String();
    if (endDate != null) params['endDate'] = endDate.toIso8601String();

    final uri = Uri.parse("$baseApi/searchevent").replace(queryParameters: params);
    final response = await http.get(uri);
    if (response.statusCode == 200) {
      List<dynamic> jsonList = jsonDecode(response.body);
      return jsonList.map((json) => EventModel.fromJson(json)).toList();
    } else {
      throw Exception("Event search failed");
    }
  }
}
