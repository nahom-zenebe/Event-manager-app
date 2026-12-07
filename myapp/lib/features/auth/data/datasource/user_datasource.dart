import 'dart:convert';
import 'package:http/http.dart' as http;
import '../model/usermodel.dart';

class UserDatasource {
  final String BaseUrl = "http://10.0.2.2:5002/api/auth";

  Future<Usermodel> signup(
      String name, String email, String password, String role) async {
    final response = await http.post(
      Uri.parse("$BaseUrl/register"),
      body: jsonEncode(
          {'name': name, 'email': email, 'password': password, 'role': role}),
      headers: {'Content-Type': 'application/json'},
    );
    if (response.statusCode == 201) {
      final data = jsonDecode(response.body);
      return Usermodel.fromJson(data['user']);
    } else {
      throw Exception("Signup Failed: ${response.body}");
    }
  }

  Future<Usermodel> login(String email, String password) async {
    final response = await http.post(
      Uri.parse("$BaseUrl/login"),
      body: jsonEncode({'email': email, 'password': password}),
      headers: {'Content-Type': 'application/json'},
    );
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return Usermodel.fromJson(data['user']);
    } else {
      throw Exception("Login Failed: ${response.body}");
    }
  }
}
