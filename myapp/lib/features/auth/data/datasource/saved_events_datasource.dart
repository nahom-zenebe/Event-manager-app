import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../Event/data/model/eventmodel.dart';

class SavedEventsDatasource {
  final String baseUrl = "http://10.0.2.2:5002/api/auth";

  Future<void> saveEvent(String eventId, String token) async {
    final response = await http.post(
      Uri.parse("$baseUrl/saved-events"),
      body: jsonEncode({'eventId': eventId}),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    if (response.statusCode != 200) {
      throw Exception("Failed to save event");
    }
  }

  Future<void> unsaveEvent(String eventId, String token) async {
    final response = await http.delete(
      Uri.parse("$baseUrl/saved-events/$eventId"),
      headers: {'Authorization': 'Bearer $token'},
    );
    if (response.statusCode != 200) {
      throw Exception("Failed to unsave event");
    }
  }

  Future<List<EventModel>> getSavedEvents(String token) async {
    final response = await http.get(
      Uri.parse("$baseUrl/saved-events"),
      headers: {'Authorization': 'Bearer $token'},
    );
    if (response.statusCode == 200) {
      List<dynamic> jsonList = jsonDecode(response.body);
      return jsonList.map((json) => EventModel.fromJson(json)).toList();
    } else {
      throw Exception("Failed to fetch saved events");
    }
  }
}
