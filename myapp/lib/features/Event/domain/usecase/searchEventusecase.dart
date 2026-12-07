import '../repository/eventrepository.dart';
import '../entities/event.dart';

class Searcheventusecase {
  final Eventrepository eventrepository;

  Searcheventusecase(this.eventrepository);

  Future<List<Event>> searchEvent(
      {String? title, String? location, String? category, String? organizer, DateTime? startDate, DateTime? endDate}) {
    return eventrepository.searchEvent(
      title: title,
      location: location,
      category: category,
      organizer: organizer,
      startDate: startDate,
      endDate: endDate,
    );
  }
}
