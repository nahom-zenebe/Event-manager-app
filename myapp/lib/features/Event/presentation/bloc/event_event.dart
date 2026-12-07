part of 'event_bloc.dart';

abstract class EventEvent {}

class CreateEvent extends EventEvent {
  final String title;
  final String location;
  final String category;
  final String image;
  final String organizer;
  final DateTime startDate;
  final DateTime endDate;

  CreateEvent({
    required this.title,
    required this.location,
    required this.category,
    required this.image,
    required this.organizer,
    required this.startDate,
    required this.endDate,
  });
}

class DeleteEvent extends EventEvent {
  final String id;
  DeleteEvent({required this.id});
}

class GetAllEvents extends EventEvent {}

class UpdateEvent extends EventEvent {
  final String id;
  final String title;
  final String location;
  final String category;
  final String image;
  final String organizer;
  final DateTime startDate;
  final DateTime endDate;

  UpdateEvent({
    required this.id,
    required this.title,
    required this.location,
    required this.category,
    required this.image,
    required this.organizer,
    required this.startDate,
    required this.endDate,
  });
}

class SearchEvent extends EventEvent {
  final String title;
  final String location;
  final String category;
  final String organizer;
  final DateTime? startDate;
  final DateTime? endDate;

  SearchEvent({
    this.title = '',
    this.location = '',
    this.category = '',
    this.organizer = '',
    this.startDate,
    this.endDate,
  });
}

class Addtocart extends EventEvent {
  final Event event;
  final String token;
  Addtocart({required this.event, required this.token});
}

class Removefromcart extends EventEvent {
  final String Eventid;
  final String token;
  Removefromcart({required this.Eventid, required this.token});
}

class LoadSavedEvents extends EventEvent {
  final String token;
  LoadSavedEvents({required this.token});
}
